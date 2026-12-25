import { env } from '@huggingface/transformers'
import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'

// Named when it held only the speech model. Renaming it would make people download everything again.
const CACHE = 'tokasi-speech'
env.allowLocalModels = false
env.cacheKey = CACHE

// Serve the runtime from this app, never a CDN, and keep it beside the models so both work offline.
async function runtime() {
  const url = new URL(wasm, location.href).href
  // The desktop app reads it from disk, and its address cannot be cached.
  if (!url.startsWith('http')) return (await fetch(url)).arrayBuffer()
  const cache = await caches.open(CACHE)
  const hit = await cache.match(url)
  if (hit) return hit.arrayBuffer()
  const res = await fetch(url)
  if (!res.ok) throw Error('Model runtime unavailable')
  for (const old of await cache.keys())
    if (old.url.startsWith(location.origin) && old.url !== url) await cache.delete(old)
  await cache.put(url, res.clone())
  return res.arrayBuffer()
}

/** Ready this worker to load a model, reporting the percentage of its weights that have arrived. */
export async function prepare(bytes: number, progress: (percent: number) => void) {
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
          const percent = Math.min(100, Math.floor((received / bytes) * 100))
          if (percent !== last) progress((last = percent))
          out.enqueue(chunk)
        },
      }),
    )
    return new Response(counted, { status: res.status, headers: res.headers })
  }
}
