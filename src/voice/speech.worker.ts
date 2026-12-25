import {
  AutoProcessor,
  AutomaticSpeechRecognitionPipeline,
  AutoTokenizer,
  WhisperForConditionalGeneration,
} from '@huggingface/transformers'
import { prepare } from '../ai/runtime'
import type { SpeechReply, SpeechRequest } from './speech'

const say = (reply: SpeechReply) => postMessage(reply)

let loaded: { repo: string; run: AutomaticSpeechRecognitionPipeline } | undefined
async function load({ repo, revision, bytes }: SpeechRequest) {
  if (loaded?.repo === repo) return loaded.run
  await loaded?.run.dispose()
  loaded = undefined
  await prepare(bytes, (progress) => say({ type: 'downloading', progress }))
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
