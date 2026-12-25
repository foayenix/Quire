import { useEffect, useRef, useState } from 'react'
import { FindLinks } from '../links/FindLinks'
import { searchable } from '../links/links'
import { FindPapers } from '../papers/FindPapers'
import { MicIcon } from '../components/glyphs'
import { getDB } from '../db'
import type { VoiceNote } from '../model/types'
import { addSection, freeSpot } from '../model/work'
import { openReader } from '../reader/openReader'
import { getState, setState, setUI, useApp, type VoiceTarget } from '../store'
import { deleteVoiceNote, startRecording, stopRecording, uploadRecording } from './recorder'
import { LANGUAGES, MODELS, saveSpeechSettings, speechSettings, transcribe, type ModelName } from './speech'
import '../styles/voice.css'

export const clock = (seconds: number) =>
  Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0')
const day = (t: number) => new Date(t).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
const openVoice = (id?: string) => setUI({ overlay: 'voice', voiceFocus: id })

/** Shown over every screen while recording, so the writer can keep reading as they talk. */
export function RecordingBar() {
  const { recording } = useApp().ui
  const [now, tick] = useState(Date.now())
  const live = recording?.phase === 'recording'
  useEffect(() => {
    if (!live) return
    tick(Date.now())
    const t = setInterval(() => tick(Date.now()), 500)
    return () => clearInterval(t)
  }, [live])
  if (!recording) return null
  return (
    <div className="recording-bar" role="region" aria-label="Recording">
      <i data-live={live || undefined} />
      <span role="status">
        {recording.phase === 'asking' ? 'Waiting for your microphone…' : live ? 'Recording' : 'Saving…'}
      </span>
      {live && (
        <>
          <span className="time">{clock(Math.max(0, (now - recording.startedAt) / 1000))}</span>
          <button className="tk-btn primary" onClick={() => stopRecording()}>
            Stop &amp; save
          </button>
          <button
            className="tk-link"
            onClick={() => {
              if (confirm('Discard this recording?')) stopRecording(false)
            }}
          >
            Discard
          </button>
        </>
      )}
    </div>
  )
}

export function noteLine(note: VoiceNote, job = getState().ui.voiceJobs[note.id]) {
  if (note.text.trim()) return note.text
  if (job?.phase === 'downloading') return 'Fetching the speech model · ' + (job.progress ?? 0) + '%'
  if (job && job.phase !== 'failed') return 'Turning speech into text…'
  return 'Not in text yet'
}

/** Voice notes about one passage or page, for the readers' side rails. */
export function PassageVoice(target: VoiceTarget) {
  const a = useApp()
  const notes = a.voiceNotes.filter((v) =>
    target.highlightId
      ? v.highlightId === target.highlightId
      : v.sourceId === target.sourceId && !v.highlightId,
  )
  return (
    <div className="passage-voice" onClick={(e) => e.stopPropagation()}>
      {notes.map((v) => (
        <button key={v.id} className="voice-line" onClick={() => openVoice(v.id)}>
          <MicIcon />
          <span>{noteLine(v)}</span>
          <small>
            {!target.highlightId && v.page ? 'p. ' + v.page + ' · ' : ''}
            {clock(v.seconds)}
          </small>
        </button>
      ))}
      <button className="tk-link record" disabled={!!a.ui.recording} onClick={() => void startRecording(target)}>
        <MicIcon /> {target.highlightId ? 'Talk about this passage' : 'Record a thought on this page'}
      </button>
    </div>
  )
}

function Player({ fileId }: { fileId: string }) {
  const [url, load] = useState('')
  const [missing, miss] = useState(false)
  useEffect(() => () => URL.revokeObjectURL(url), [url])
  if (missing) return <p>This recording is no longer stored here. Its words are below.</p>
  if (url) return <audio controls autoPlay src={url} aria-label="Recording" />
  return (
    <button
      className="tk-btn"
      onClick={async () => {
        const blob = await (await getDB()).get('files', fileId)
        if (blob) load(URL.createObjectURL(blob))
        else miss(true)
      }}
    >
      ▶ Listen
    </button>
  )
}

function SpeechSetup({ onReady }: { onReady: () => void }) {
  const [settings, change] = useState(speechSettings)
  const update = (patch: Partial<typeof settings>) => {
    const next = { ...settings, ...patch }
    saveSpeechSettings(next)
    change(next)
  }
  const fields = (
    <div className="speech-fields">
      <label>
        I speak
        <select value={settings.language} onChange={(e) => update({ language: e.target.value })}>
          {LANGUAGES.map(([code, name]) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Speech model
        <select value={settings.model} onChange={(e) => update({ model: e.target.value as ModelName })}>
          {Object.entries(MODELS).map(([key, m]) => (
            <option key={key} value={key}>
              {m.label} · {m.size}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
  if (settings.on)
    return (
      <details className="speech-setup">
        <summary>Speech to text settings</summary>
        {fields}
        <p>
          Recordings are transcribed on this device. Choosing a different model downloads it from Hugging Face the
          next time you transcribe.
        </p>
        <button className="tk-link" onClick={() => update({ on: false })}>
          Turn off automatic transcription
        </button>
      </details>
    )
  return (
    <div className="notice speech-setup">
      <strong>Turn your recordings into text, for free</strong>
      <p>
        Tokasi downloads a speech model once from Hugging Face, then transcribes on this device. Your recordings
        are not sent anywhere.
      </p>
      {fields}
      <button
        className="tk-btn primary"
        onClick={() => {
          update({ on: true })
          onReady()
        }}
      >
        Download and transcribe · {MODELS[settings.model].size}
      </button>
    </div>
  )
}

function NoteCard({ note, focused }: { note: VoiceNote; focused: boolean }) {
  const a = useApp()
  const ref = useRef<HTMLElement>(null)
  const job = a.ui.voiceJobs[note.id]
  const busy = !!job && job.phase !== 'failed'
  const passage = a.highlights.find((h) => h.id === note.highlightId)
  const paper = a.sources.find((s) => s.id === note.sourceId)
  const section = a.blocks.find((b) => b.voiceNoteId === note.id)
  const patch = (p: Partial<VoiceNote>) =>
    setState((s) => ({ voiceNotes: s.voiceNotes.map((v) => (v.id === note.id ? { ...v, ...p } : v)) }))
  useEffect(() => {
    if (focused) ref.current?.scrollIntoView({ block: 'center' })
  }, [focused])
  return (
    <article ref={ref} className="voice-note" data-voice-note={note.id} data-focused={focused || undefined}>
      <header>
        <strong>{note.name ?? day(note.createdAt)}</strong>
        <span className="time">{clock(note.seconds)}</span>
      </header>
      {paper && (
        <button
          className="tk-link"
          onClick={() => {
            setUI({ overlay: null })
            openReader(paper.id, passage?.id)
          }}
        >
          {paper.title}
          {(passage?.page ?? note.page) ? ' · p. ' + (passage?.page ?? note.page) : ''} →
        </button>
      )}
      {passage && <blockquote>{passage.text}</blockquote>}
      {!passage && a.highlights.length > 0 && (
        <label className="link-passage">
          About a passage?
          <select
            value=""
            onChange={(e) => {
              const h = a.highlights.find((x) => x.id === e.target.value)
              if (h) patch({ highlightId: h.id, sourceId: h.sourceId, page: h.page })
            }}
          >
            <option value="">Choose a highlight to link</option>
            {a.highlights.map((h) => (
              <option key={h.id} value={h.id}>
                {a.sources.find((s) => s.id === h.sourceId)?.title} · p. {h.page} · {h.text.slice(0, 80)}
              </option>
            ))}
          </select>
        </label>
      )}
      {note.fileId ? (
        <Player fileId={note.fileId} />
      ) : (
        <p>The recording was deleted. Its words were kept in a recovery point.</p>
      )}
      <textarea
        aria-label="What you said"
        placeholder={busy ? noteLine(note, job) : 'Type what you said, or transcribe the recording.'}
        value={note.text}
        onChange={(e) => patch({ text: e.target.value })}
      />
      {busy && (
        <p role="status" className="voice-status">
          {job.phase === 'waiting' ? 'Waiting for the note before it…' : noteLine({ ...note, text: '' }, job)}
        </p>
      )}
      {job?.error && (
        <p role="alert" className="voice-status">
          {job.error}
        </p>
      )}
      {note.heard !== undefined && note.heard !== note.text && (
        <details>
          <summary>Original transcript</summary>
          <p>{note.heard}</p>
          <button
            className="tk-link"
            onClick={() => {
              if (!note.text.trim() || confirm('Replace your edited words with the original transcript?'))
                patch({ text: note.heard })
            }}
          >
            Put this back
          </button>
        </details>
      )}
      {!passage && a.sources.length > 0 && searchable(note.text) && (
        <FindLinks queries={[{ key: note.id, text: note.text.trim() }]} from="voice" label="Find passages about this" />
      )}
      {searchable(note.text) && <FindPapers queries={[{ key: note.id, text: note.text.trim() }]} />}
      <footer>
        {note.fileId && !note.heard && !busy && speechSettings().on && (
          <button className="tk-btn" onClick={() => void transcribe(note.id)}>
            {job ? 'Try again' : 'Transcribe'}
          </button>
        )}
        <button
          className="tk-btn"
          disabled={!note.text.trim()}
          onClick={() => {
            if (section) addSectionFor(section.id)
            else addSection(note.highlightId, { id: note.id, text: note.text })
          }}
        >
          {section ? 'Open its section' : 'Start a section with these words'}
        </button>
        <button
          className="tk-btn"
          onClick={() => {
            if (!note.position) {
              const v = a.thesis.viewport
              const centre = { x: (innerWidth / 2 - v.x) / v.zoom - 115, y: (innerHeight / 2 - v.y) / v.zoom - 75 }
              patch({ position: freeSpot(a, centre, 230, 150) })
            }
            setUI({
              overlay: null,
              view: 'canvas',
              readerSourceId: null,
              readerOrigin: undefined,
              returnToDesk: undefined,
              focusObjectId: note.id,
            })
          }}
        >
          {note.position ? 'Show on canvas' : 'Place on canvas'}
        </button>
        <button
          className="tk-link"
          disabled={busy}
          onClick={() => {
            if (confirm('Delete this voice note and its recording? This cannot be undone.'))
              void deleteVoiceNote(note).catch(() =>
                setUI({ toast: 'The recording could not be erased just now. Check your storage.' }),
              )
          }}
        >
          Delete
        </button>
      </footer>
    </article>
  )
}
const addSectionFor = (blockId: string) =>
  setUI({ view: 'canvas', overlay: 'desk', readerSourceId: null, voiceFocus: undefined, draftTarget: blockId })

/** Every recorded thought in this thesis. */
export function VoicePanel() {
  const a = useApp()
  const [problem, say] = useState('')
  const [reading, read] = useState(false)
  const close = () => setUI({ overlay: null, voiceFocus: undefined })
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      close()
    }
    window.addEventListener('keydown', escape, true)
    return () => window.removeEventListener('keydown', escape, true)
  }, [])
  const notes = [...a.voiceNotes].sort((x, y) => y.createdAt - x.createdAt)
  return (
    <div className="tk-shade">
      <section className="tk-modal wide voice-panel">
        <header>
          <h2>Voice notes</h2>
          <button className="tk-btn" onClick={close}>
            Done
          </button>
        </header>
        <div className="tk-scroll">
          <div className="voice-actions">
            <button
              className="tk-btn primary"
              disabled={!!a.ui.recording}
              onClick={() => {
                close()
                void startRecording()
              }}
            >
              <MicIcon /> Record a thought
            </button>
            <label className="tk-btn">
              {reading ? 'Reading…' : 'Upload a recording'}
              <input
                type="file"
                className="file-access"
                accept="audio/*,.m4a,.mp3,.wav,.ogg,.opus,.webm,.aac,.flac"
                disabled={reading}
                onChange={async (e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (!file) return
                  say('')
                  read(true)
                  await uploadRecording(file).catch((x) => say(x instanceof Error ? x.message : 'Upload failed.'))
                  read(false)
                }}
              />
            </label>
          </div>
          {problem && (
            <p className="notice" role="alert">
              {problem}
            </p>
          )}
          <SpeechSetup
            onReady={() => {
              for (const v of getState().voiceNotes) if (v.fileId && v.heard === undefined) void transcribe(v.id)
            }}
          />
          {!notes.length && (
            <p>
              Nothing recorded yet. Record a thought here, or choose Talk about this passage beside a highlight
              while you read.
            </p>
          )}
          {notes.map((v) => (
            <NoteCard key={v.id} note={v} focused={a.ui.voiceFocus === v.id} />
          ))}
        </div>
      </section>
    </div>
  )
}

/** In the manuscript: where a section's first words were spoken. */
export function SpokenOrigin({ noteId }: { noteId: string }) {
  const note = useApp().voiceNotes.find((v) => v.id === noteId)
  if (!note) return null
  return (
    <button className="tk-link spoken-origin" onClick={() => openVoice(note.id)}>
      <MicIcon /> Begun from your voice note · {day(note.createdAt)} · {clock(note.seconds)}
    </button>
  )
}
