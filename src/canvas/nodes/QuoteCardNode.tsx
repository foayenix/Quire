import { memo, useMemo } from 'react'
import { useReactFlow, type NodeProps } from '@xyflow/react'
import { useApp, getState } from '../../store'
import { startDragCite } from '../dragCite'
import { mapScale, useMapMode } from '../mapMode'

/** Quote card — a loose highlight on canvas, yellow paper, frame #2a. */
export const QuoteCardNode = memo(function QuoteCardNode({ id, selected }: NodeProps) {
  const app = useApp()
  const { screenToFlowPosition } = useReactFlow()
  const { mapMode, zoom } = useMapMode()
  const card = useMemo(() => app.quoteCards.find((q) => q.id === id), [app.quoteCards, id])
  const highlight = useMemo(
    () => app.highlights.find((h) => h.id === card?.highlightId),
    [app.highlights, card],
  )
  const source = useMemo(
    () => app.sources.find((s) => s.id === highlight?.sourceId),
    [app.sources, highlight],
  )
  if (!card || !highlight) return null

  if (mapMode) {
    const s = mapScale(zoom)
    return (
      <div className="q-fade-in" style={{ width: 80 * s, height: 34 * s }}>
        <div
          style={{
            transform: `scale(${s})`,
            transformOrigin: 'top left',
            width: 80,
            height: 34,
            background: 'var(--hl-quote-card)',
            border: selected ? '1.5px solid var(--accent)' : '1px solid rgba(42,37,30,.16)',
            borderRadius: 3,
            padding: '6px 7px',
          }}
        >
          <div style={{ width: '80%', height: 2.5, borderRadius: 2, background: 'rgba(74,66,56,.25)' }} />
          <div style={{ width: '55%', height: 2.5, borderRadius: 2, background: 'rgba(74,66,56,.15)', marginTop: 4 }} />
        </div>
      </div>
    )
  }

  const text = highlight.text
  const quoted = text.startsWith('…') ? `“${text}”` : `“…${text}…”`

  return (
    <div
      data-quote-id={id}
      onPointerDown={(e) => {
        if (getState().ui.activeTool !== 'thread') return
        e.stopPropagation()
        e.preventDefault()
        const pt = screenToFlowPosition({ x: e.clientX, y: e.clientY })
        startDragCite({
          sourceId: highlight.sourceId,
          highlightId: highlight.id,
          originPoint: pt,
          cursorPoint: pt,
        })
      }}
      style={{
        cursor: app.ui.activeTool === 'thread' ? 'crosshair' : undefined,
        width: 230,
        background: 'var(--hl-quote-card)',
        border: selected ? 'var(--selection-border)' : '1px solid rgba(42,37,30,.15)',
        borderRadius: 7,
        padding: '10px 13px',
        boxShadow: selected ? 'var(--selection-glow)' : '0 1px 2px rgba(42,37,30,.06)',
      }}
    >
      <div style={{ font: 'italic 400 12px/1.55 var(--font-serif)', color: 'var(--quote-ink)' }}>{quoted}</div>
      <div style={{ font: '400 10px var(--font-sans)', color: 'var(--ink-tertiary)', marginTop: 6 }}>
        {source?.authors} {source?.year} · p. {highlight.page}
      </div>
    </div>
  )
})
