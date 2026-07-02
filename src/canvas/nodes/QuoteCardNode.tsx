import { memo, useMemo } from 'react'
import type { NodeProps } from '@xyflow/react'
import { useApp } from '../../store'

/** Quote card — a loose highlight on canvas, yellow paper, frame #2a. */
export const QuoteCardNode = memo(function QuoteCardNode({ id, selected }: NodeProps) {
  const app = useApp()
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

  const text = highlight.text
  const quoted = text.startsWith('…') ? `“${text}”` : `“…${text}…”`

  return (
    <div
      data-quote-id={id}
      style={{
        width: 230,
        background: 'var(--hl-quote-card)',
        border: selected ? 'var(--selection-border)' : '1px solid rgba(42,37,30,.15)',
        borderRadius: 7,
        padding: '10px 13px',
        boxShadow: selected ? 'var(--selection-glow)' : '0 1px 2px rgba(42,37,30,.06)',
      }}
    >
      <div style={{ font: 'italic 400 12px/1.55 var(--font-serif)', color: '#4A4238' }}>{quoted}</div>
      <div style={{ font: '400 10px var(--font-sans)', color: 'var(--ink-tertiary)', marginTop: 6 }}>
        {source?.authors} {source?.year} · p. {highlight.page}
      </div>
    </div>
  )
})
