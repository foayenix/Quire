import { eraseRecordings, getDB } from '../db'
import type { VoiceNote } from '../model/types'
import { freeSpot } from '../model/work'
import { getState, newId, setState, setUI, type VoiceTarget } from '../store'
import { flushSave } from '../store/persist'
import { decode, speechSettings, transcribe } from './speech'

/** Longest recording. Decoding holds the whole take in memory, so long sessions are split. */
export const MAX_MINUTES = 30

interface Take {
  thesisId: string
  stop: (keep: boolean) => void
}
let take: Take | undefined

const hold = (e: BeforeUnloadEvent) => {
  e.preventDefault()
  e.returnValue = true
}

/** Record until the writer stops. Runs outside any one screen, so they can turn pages while they talk. */
export async function startRecording(target: VoiceTarget = {}) {
  if (getState().ui.recording) return
  setUI({ recording: { phase: 'asking', startedAt: 0, target }, toast: null })
  let stream: MediaStream | undefined
  try {
    if (!navigator.mediaDevices || !window.MediaRecorder) throw Error('unsupported')
    stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find((t) =>
      MediaRecorder.isTypeSupported(t),
    )
    const recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32000 })
    const chunks: Blob[] = []
    const thesisId = getState().thesis.id
    const startedAt = Date.now()
    let keep = true
    const limit = setTimeout(() => {
      setUI({ toast: MAX_MINUTES + ' minutes recorded and saved. Start another to carry on.' })
      recorder.stop()
    }, MAX_MINUTES * 60000)
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data)
    }
    recorder.onstop = async () => {
      clearTimeout(limit)
      stream?.getTracks().forEach((t) => t.stop())
      take = undefined
      const seconds = Math.max(1, Math.round((Date.now() - startedAt) / 1000))
      if (keep && chunks.length) {
        setUI((u) => ({ recording: u.recording && { ...u.recording, phase: 'saving' } }))
        await keepAudio(new Blob(chunks, { type: recorder.mimeType }), { seconds, ...target }, thesisId)
      }
      window.removeEventListener('beforeunload', hold)
      setUI({ recording: null })
    }
    take = {
      thesisId,
      stop: (save) => {
        keep = save
        if (recorder.state !== 'inactive') recorder.stop()
      },
    }
    window.addEventListener('beforeunload', hold)
    recorder.start(1000)
    setUI({ recording: { phase: 'recording', startedAt, target } })
  } catch (e) {
    stream?.getTracks().forEach((t) => t.stop())
    const name = e instanceof Error ? e.name : ''
    setUI({
      recording: null,
      toast:
        name === 'NotAllowedError'
          ? 'Tokasi needs permission to use the microphone. Allow it in your browser or system settings, then try again.'
          : name === 'NotFoundError'
            ? 'No microphone was found. You can upload a recording in Voice notes.'
            : 'Recording is not available here. You can upload a recording in Voice notes.',
    })
  }
}

export const stopRecording = (keep = true) => take?.stop(keep)

/** Store the recording first. Transcription can fail or wait; the thought must not be lost. */
async function keepAudio(blob: Blob, about: Omit<VoiceNote, 'id' | 'createdAt' | 'text'>, thesisId: string) {
  const note: VoiceNote = { ...about, id: newId('voice'), createdAt: Date.now(), text: '', fileId: newId('file') }
  try {
    const db = await getDB()
    await db.put('files', blob, note.fileId!)
    if (getState().thesis.id !== thesisId && (await db.getKey('thesis', thesisId))) {
      // The writer opened another thesis while talking. File the note where it was begun.
      const tx = db.transaction('voiceNotes', 'readwrite')
      await tx.store.put([...((await tx.store.get(thesisId)) ?? []), note], thesisId)
      await tx.done
      setUI({ toast: 'Voice note saved in the thesis where you began recording.' })
      return
    }
    const s = getState()
    if (!note.sourceId) {
      const v = s.thesis.viewport
      const centre = { x: (innerWidth / 2 - v.x) / v.zoom - 115, y: (innerHeight / 2 - v.y) / v.zoom - 75 }
      note.position = freeSpot(s, centre, 230, 150)
    }
    setState({ voiceNotes: [...s.voiceNotes, note] })
    await flushSave()
  } catch {
    // Hand the only copy back rather than losing it.
    if (!getState().voiceNotes.some((v) => v.id === note.id)) {
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = 'Tokasi voice note.' + (/mp4/.test(blob.type) ? 'm4a' : /ogg/.test(blob.type) ? 'ogg' : 'webm')
      link.click()
      setUI({ toast: 'There was no room to store that recording, so it was sent to your downloads.' })
    }
    return
  }
  if (speechSettings().on) void transcribe(note.id)
  else setUI({ toast: 'Voice note saved. Open Voice notes to turn it into text.' })
}

const TYPES: Record<string, string> = {
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  opus: 'audio/ogg',
  webm: 'audio/webm',
  aac: 'audio/aac',
  flac: 'audio/flac',
}
export async function uploadRecording(file: File) {
  const thesisId = getState().thesis.id
  const type = /^audio\/[\w.+-]+$/.test(file.type)
    ? file.type
    : TYPES[file.name.split('.').at(-1)!.toLowerCase()]
  if (!type) throw Error('Choose an audio file, such as M4A, MP3 or WAV.')
  if (file.size > 200 * 1024 * 1024) throw Error('That file is over 200 MB. Split it into shorter recordings.')
  const seconds = await decode(file).then(
    (audio) => Math.max(1, Math.round(audio.length / 16000)),
    () => {
      throw Error('That recording could not be read. Try exporting it as MP3 or WAV.')
    },
  )
  if (seconds > MAX_MINUTES * 60)
    throw Error('That recording is over ' + MAX_MINUTES + ' minutes. Split it into shorter ones.')
  await keepAudio(new Blob([file], { type }), { seconds, name: file.name }, thesisId)
}

/** Remove a note and erase its recording, unless a restored copy of the project still uses it. */
export async function deleteVoiceNote(note: VoiceNote) {
  setState((s) => ({ voiceNotes: s.voiceNotes.filter((v) => v.id !== note.id) }))
  await flushSave()
  await eraseRecordings([note])
}
