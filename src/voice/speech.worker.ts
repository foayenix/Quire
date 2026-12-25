import {
  AutoProcessor,
  AutomaticSpeechRecognitionPipeline,
  AutoTokenizer,
  env,
  WhisperForConditionalGeneration,
} from '@huggingface/transformers'
import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import type { SpeechReply, SpeechRequest } from './speech'

const CACHE = 'tokasi-speech'
const say = (reply: SpeechReply) => postMessage(reply)

env.allowLocalModels = false
env.cacheKey = CACHE

// Serve the runtime from this app, never a CDN, and keep it beside the model so both work offline.
async function runtime() {
  const url = new URL(wasm, location.href).href
  // The desktop app reads it from disk, and its address cannot be cached.
  if (!url.startsWith('http')) return (await fetch(url)).arrayBuffer()
  const cache = await caches.open(CACHE)
  const hit = await cache.match(url)
  if (hit) return hit.arrayBuffer()
  const res = await fetch(url)
  if (!res.ok) throw Error('Speech runtime unavailable')
  for (const old of await cache.keys())
    if (old.url.startsWith(location.origin) && old.url !== url) await cache.delete(old)
  await cache.put(url, res.clone())
  return res.arrayBuffer()
}

let loaded: { repo: string; run: AutomaticSpeechRecognitionPipeline } | undefined
async function load({ repo, revision, bytes }: SpeechRequest) {
  if (loaded?.repo === repo) return loaded.run
  await loaded?.run.dispose()
  loaded = undefined
  const wasmEnv = env.backends.onnx.wasm!
  wasmEnv.wasmPaths = undefined
  wasmEnv.wasmBinary ??= await runtime()
  let received = 0,
    last = -1
  // Count the model weights as they arrive. A cached model never reaches this.
  env.fetch = async (input, init) => {
    // Before reading the pinned files, the library asks main whether a tokenizer exists. It does.
    if (String(input).includes('/resolve/main/')) return new Response(null)
    const res = await fetch(input, init)
    if (!res.body || !String(input).endsWith('.onnx')) return res
    const counted = res.body.pipeThrough(
      new TransformStream<Uint8Array, Uint8Array>({
        transform(chunk, out) {
          received += chunk.length
          const progress = Math.min(100, Math.floor((received / bytes) * 100))
          if (progress !== last) say({ type: 'downloading', progress: (last = progress) })
          out.enqueue(chunk)
        },
      }),
    )
    return new Response(counted, { status: res.status, headers: res.headers })
  }
  // The library's own pipeline() sizes its download from the unpinned main branch every time, which would
  // fail offline, so load the parts directly.
  const [tokenizer, processor, model] = await Promise.all([
    AutoTokenizer.from_pretrained(repo, { revision }),
    AutoProcessor.from_pretrained(repo, { revision }),
    WhisperForConditionalGeneration.from_pretrained(repo, {
      revision,
      device: 'wasm',
      // A compressed encoder loses accuracy on accents and background noise, so only the decoder is compressed.
      dtype: { encoder_model: 'fp32', decoder_model_merged: 'q8' },
    }),
  ])
  const run = new AutomaticSpeechRecognitionPipeline({
    task: 'automatic-speech-recognition',
    model,
    tokenizer,
    processor,
  })
  loaded = { repo, run }
  return run
}

self.onmessage = async ({ data }: MessageEvent<SpeechRequest>) => {
  let stage: 'model' | 'speech' = 'model'
  try {
    const run = await load(data)
    stage = 'speech'
    say({ type: 'transcribing' })
    const out = await run(data.audio, {
      language: data.language,
      task: 'transcribe',
      chunk_length_s: 30,
      stride_length_s: 5,
    })
    say({ type: 'done', text: (Array.isArray(out) ? out.map((x) => x.text).join(' ') : out.text).trim() })
  } catch (e) {
    console.warn('Speech recognition failed', e)
    say({ type: 'failed', stage })
  }
}
