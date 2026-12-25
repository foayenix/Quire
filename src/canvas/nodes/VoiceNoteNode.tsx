import { memo } from 'react'
import type { NodeProps } from '@xyflow/react'
import { MicIcon } from '../../components/glyphs'
import { setUI, useApp } from '../../store'
import { clock, noteLine } from '../../voice/VoiceNotes'
import { mapScale, useMapMode } from '../mapMode'

/** A recorded thought on the canvas. Opens in Voice notes. */
export const VoiceNoteNode = memo(function VoiceNoteNode({ id, selected }: NodeProps) {
  const app = useApp()
  const { mapMode, zoom } = useMapMode()
  const note = app.voiceNotes.find((v) => v.id === id)
  if (!note) return null
  const paper = app.sources.find((s) => s.id === note.sourceId)
  if (mapMode) {
    const s = mapScale(zoom)
    return (
      <div className="q-fade-in" style={{ width: 80 * s, height: 34 * s }}>
        <div
          className="voice-card mini"
          data-selected={selected || undefined}
          style={{ transform: `scale(${s})`, transformOrigin: 'top left' }}
        >
          <MicIcon />
        </div>
      </div>
    )
  }
  const open = () => setUI({ overlay: 'voice', voiceFocus: id })
  return (
    <div className="voice-card" data-voice-id={id} data-selected={selected || undefined} onDoubleClick={open}>
      <p>{noteLine(note, app.ui.voiceJobs[id])}</p>
      <div>
        <MicIcon />
        <span>
          {clock(note.seconds)}
          {paper ? ' · ' + paper.authors + ' ' + paper.year : ''}
        </span>
        <button className="tk-link nodrag" onClick={open}>
          Open
        </button>
      </div>
    </div>
  )
})
