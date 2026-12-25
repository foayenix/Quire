import { getDB } from '../db'
import { getState, setState, setUI, type VoiceJob } from '../store'

/**
 * Speech to text on this device. Nothing is fetched until the writer asks for a speech model; after that
 * the model stays in this browser's cache and recordings are read by a worker. No audio leaves the page.
 */

// Revisions are pinned so the files behind a release cannot change underneath it.
export const MODELS = {
  base: {
    label: 'Standard',
    size: '140 MB',
    repo: 'onnx-community/whisper-base',
    revision: '27a07b4b52b3a4c5886134bb4320e93e1a4bbc7c',
    bytes: 136161393,
  },
  small: {
    label: 'More accurate, slower',
    size: '515 MB',
    repo: 'onnx-community/whisper-small',
    revision: '36050c46d777d46dc4b5f43f6d90574fc38f8732',
    bytes: 509576715,
  },
} as const
export type ModelName = keyof typeof MODELS

export const LANGUAGES = [
  ['en', 'English'],
  ['af', 'Afrikaans'],
  ['ar', 'Arabic'],
  ['bn', 'Bengali'],
  ['zh', 'Chinese'],
  ['nl', 'Dutch'],
  ['fr', 'French'],
  ['de', 'German'],
  ['el', 'Greek'],
  ['ha', 'Hausa'],
  ['hi', 'Hindi'],
  ['id', 'Indonesian'],
  ['it', 'Italian'],
  ['ja', 'Japanese'],
  ['ko', 'Korean'],
  ['fa', 'Persian'],
  ['pl', 'Polish'],
  ['pt', 'Portuguese'],
  ['ru', 'Russian'],
  ['es', 'Spanish'],
  ['sw', 'Swahili'],
  ['sv', 'Swedish'],
  ['tr', 'Turkish'],
  ['uk', 'Ukrainian'],
  ['ur', 'Urdu'],
  ['vi', 'Vietnamese'],
  ['yo', 'Yoruba'],
] as const

export interface SpeechSettings {
  /** The writer has agreed to download the chosen model */
  on: boolean
  model: ModelName
  language: string
}
const KEY = 'tokasi-speech'
export function speechSettings(): SpeechSettings {
  const fallback: SpeechSettings = { on: false, model: 'base', language: 'en' }
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}')
    return {
      on: saved.on === true,
      model: saved.model === 'small' ? 'small' : 'base',
      language: LANGUAGES.some(([code]) => code === saved.language) ? saved.language : 'en',
    }
  } catch {
    return fallback
  }
}
export function saveSpeechSettings(next: SpeechSettings) {
  localStorage.setItem(KEY, JSON.stringify(next))
}

/** Decode to the 16 kHz mono the recogniser expects. */
export async function decode(blob: Blob) {
  const audio = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await blob.arrayBuffer())
  const left = audio.getChannelData(0)
  if (audio.numberOfChannels === 1) return left
  const right = audio.getChannelData(1)
  return left.map((v, i) => (v + right[i]) / 2)
}

export interface SpeechRequest {
  audio: Float32Array<ArrayBuffer>
  repo: string
  revision: string
  /** Size of the model weights, for progress */
  bytes: number
  language: string
}
export type SpeechReply =
  | { type: 'downloading'; progress: number }
  | { type: 'transcribing' }
  | { type: 'done'; text: string }
  | { type: 'failed'; stage: 'model' | 'speech' }

let worker: Worker | undefined
let idle: ReturnType<typeof setTimeout> | undefined
// The loaded model holds several hundred megabytes, so let it go when the writer has moved on.
function release() {
  worker?.terminate()
  worker = undefined
}
function recognise(request: SpeechRequest, report: (job: VoiceJob) => void) {
  clearTimeout(idle)
  worker ??= new Worker(new URL('./speech.worker.ts', import.meta.url), { type: 'module' })
  const current = worker
  return new Promise<string>((resolve, reject) => {
    current.onmessage = ({ data }: MessageEvent<SpeechReply>) => {
      if (data.type === 'downloading') report({ phase: 'downloading', progress: data.progress })
      else if (data.type === 'transcribing') report({ phase: 'transcribing' })
      else if (data.type === 'done') resolve(data.text)
      else
        reject(
          Error(
            data.stage === 'model'
              ? 'The speech model could not be loaded. Check your connection and storage space, then try again. Your recording is safe.'
              : 'This recording could not be transcribed. Your recording is safe.',
          ),
        )
    }
    current.onerror = () => {
      release()
      reject(Error('Transcription stopped. Your recording is safe, so you can try again.'))
    }
    current.postMessage(request, [request.audio.buffer])
  }).finally(() => {
    idle = setTimeout(release, 120000)
  })
}

function report(id: string, job?: VoiceJob) {
  setUI((u) => {
    const { [id]: _, ...rest } = u.voiceJobs
    return { voiceJobs: job ? { ...rest, [id]: job } : rest }
  })
}

let queue: Promise<void> = Promise.resolve()
/** Transcribe one note after any already waiting. Typed words are never overwritten. */
export function transcribe(id: string) {
  const running = getState().ui.voiceJobs[id]
  if (running && running.phase !== 'failed') return queue
  report(id, { phase: 'waiting' })
  queue = queue.then(async () => {
    try {
      const note = getState().voiceNotes.find((v) => v.id === id)
      const blob = note?.fileId && (await (await getDB()).get('files', note.fileId))
      if (!blob) throw Error('This recording is no longer stored here.')
      const audio = await decode(blob).catch(() => {
        throw Error('This recording could not be read.')
      })
      // Whisper invents polite phrases when given silence.
      if (!audio.some((v) => Math.abs(v) > 0.01))
        throw Error('No speech was heard. Check that the right microphone is selected.')
      const { model, language } = speechSettings()
      const { repo, revision, bytes } = MODELS[model]
      const heard = await recognise({ audio, repo, revision, bytes, language }, (job) => report(id, job))
      if (!heard) throw Error('No words were recognised in this recording.')
      setState((s) => ({
        voiceNotes: s.voiceNotes.map((v) => (v.id === id ? { ...v, heard, text: v.text.trim() ? v.text : heard } : v)),
      }))
      report(id)
    } catch (e) {
      report(id, { phase: 'failed', error: e instanceof Error ? e.message : 'Transcription failed.' })
    }
  })
  return queue
}
