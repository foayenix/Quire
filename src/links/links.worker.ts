import { AutoModel, AutoTokenizer, FeatureExtractionPipeline } from '@huggingface/transformers'
import { prepare } from '../ai/runtime'
import { MODEL, type LinkReply, type LinkRequest } from './model'

const say = (reply: LinkReply) => postMessage(reply)

let loading: Promise<FeatureExtractionPipeline> | undefined
async function load() {
  await prepare(MODEL.bytes, (progress) => say({ type: 'downloading', progress }))
  const { repo, revision } = MODEL
  // Loaded in parts so that every file comes from the pinned revision, which also keeps it working offline.
  const [tokenizer, model] = await Promise.all([
    AutoTokenizer.from_pretrained(repo, { revision }),
    AutoModel.from_pretrained(repo, { revision, device: 'wasm', dtype: 'q8' }),
  ])
  return new FeatureExtractionPipeline({ task: 'feature-extraction', model, tokenizer })
}

self.onmessage = async ({ data }: MessageEvent<LinkRequest>) => {
  try {
    loading ??= load()
    const run = await loading
    const out = await run(data.texts, { pooling: 'mean', normalize: true })
    say({ type: 'done', vectors: out.data as Float32Array })
  } catch (e) {
    loading = undefined
    console.warn('Matching failed', e)
    say({ type: 'failed' })
  }
}
