import { useMemo } from 'react'
import { useApp, setState, setUI, getState } from '../store'
import type { Stitch, ThreadType, XY } from '../model/types'
import { footnoteNumbers } from '../model/derive'
import { openReader } from '../reader/openReader'

const TYPES: ThreadType[] = ['cites', 'supports', 'contradicts']

/** Thread management popover at the curve midpoint — frame #4d. */
export function StitchPopover({ stitch, midpoint }: { stitch: Stitch; midpoint: XY }) {
  const app = useApp()
  const source = app.sources.find((s) => s.id === stitch.sourceId)
  const highlight = app.highlights.find((h) => h.id === stitch.highlightId)
  const block = app.blocks.find((b) => b.id === stitch.blockId)

  const numbers = useMemo(() => footnoteNumbers(app), [app.blocks, app.stitches])
  const footnote = numbers.get(stitch.id)
  const maxFootnote = Math.max(0, ...numbers.values())

  if (!source || !block) return null

  const blockNo = block.kicker.split(' — ')[0]
  const sentenceIdx = block.sentences.findIndex((s) => s.id === stitch.sentenceId) + 1
  const authorName = source.authors.split(/,|&/)[0].trim()
  const lastStitch = app.stitches.filter((s) => s.sourceId === source.id).length === 1

  const quote = highlight ? `“…${highlight.text.replace(/^…|…$/g, '')}…”` : `${source.title} — ${source.authors} ${source.year}`

  const provenance = [
    `${authorName} ${source.year}${highlight ? `, p. ${highlight.page}` : ''}`,
    `→ ${blockNo}, sentence ${sentenceIdx}`,
    footnote !== undefined ? `· footnote ${footnote}` : '· loose block, no footnote',
  ].join(' ')

  const consequence =
    footnote === undefined
      ? `This stitch is in a loose block — unpicking changes no footnotes${lastStitch ? `, but drops ${authorName} from the bibliography` : ''}.`
      : footnote < maxFootnote
        ? `Unpicking renumbers footnotes ${footnote + 1}–${maxFootnote}${lastStitch ? ` and drops ${authorName} from the bibliography` : ''}${lastStitch ? ' if this is their last stitch' : ''}.`
        : `Unpicking removes footnote ${footnote}; nothing renumbers${lastStitch ? `, but ${authorName} leaves the bibliography` : ''}.`

  const setType = (type: ThreadType) => {
    const s = getState()
    setState({ stitches: s.stitches.map((st) => (st.id === stitch.id ? { ...st, type } : st)) })
  }

  const unpick = () => {
    const s = getState()
    setState({ stitches: s.stitches.filter((st) => st.id !== stitch.id) })
    setUI({ selection: null })
  }

  return (
    <div
      style={{
        position: 'absolute',
        left: midpoint.x - 150,
        top: midpoint.y + 28,
        width: 300,
        background: 'var(--paper)',
        border: '1px solid rgba(42,37,30,.15)',
        borderRadius: 10,
        boxShadow: 'var(--shadow-popover)',
        overflow: 'hidden',
        zIndex: 902,
        pointerEvents: 'all',
        cursor: 'default',
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <div style={{ padding: '12px 16px 10px', borderBottom: '1px solid var(--border-hairline)' }}>
        <div style={{ font: 'italic 400 12px/1.55 var(--font-serif)', color: 'var(--quote-ink)' }}>{quote}</div>
        <div style={{ font: '400 10px var(--font-sans)', color: 'var(--ink-tertiary)', marginTop: 4 }}>
          {provenance}
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          gap: 2,
          background: 'var(--field)',
          borderRadius: 8,
          padding: 3,
          margin: '12px 14px',
        }}
      >
        {TYPES.map((t) => (
          <button
            key={t}
            onClick={() => setType(t)}
            style={{
              flex: 1,
              textAlign: 'center',
              font: `${t === stitch.type ? 500 : 400} 11px var(--font-sans)`,
              color: t === stitch.type ? 'var(--on-accent)' : 'var(--ink-secondary)',
              background: t === stitch.type ? 'var(--accent)' : 'transparent',
              border: 'none',
              borderRadius: 6,
              padding: '5px 0',
            }}
          >
            {t}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', padding: '2px 6px 8px' }}>
        <ActionRow
          icon={
            <svg width={12} height={12} viewBox="0 0 16 16">
              <path d="M3 8h10M9 4l4 4-4 4" stroke="var(--ink-secondary)" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </svg>
          }
          label="Open the highlight in the Reader"
          onClick={() => openReader(source.id, highlight?.id)}
        />
        <ActionRow
          icon={
            <svg width={12} height={12} viewBox="0 0 16 16">
              <path d="M4 6 2 8l2 2M12 6l2 2-2 2M2 8h12" stroke="var(--ink-secondary)" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </svg>
          }
          label="Move the anchor to another sentence"
          onClick={() => setUI({ toast: 'Drag the anchor circle to another sentence to move the stitch.' })}
        />
        <ActionRow
          icon={
            <svg width={12} height={12} viewBox="0 0 16 16">
              <path d="M3 13 C 5 6, 11 10, 13 3" stroke="var(--accent)" strokeWidth={1.4} strokeLinecap="round" strokeDasharray="3 3" fill="none" />
            </svg>
          }
          label="Unpick the stitch"
          accent
          onClick={unpick}
        />
      </div>

      <div
        style={{
          padding: '9px 16px',
          borderTop: '1px solid var(--border-hairline)',
          font: '400 10.5px/1.5 var(--font-sans)',
          color: 'var(--ink-faint)',
        }}
      >
        {consequence}
      </div>
    </div>
  )
}

function ActionRow({
  icon,
  label,
  accent = false,
  onClick,
}: {
  icon: React.ReactNode
  label: string
  accent?: boolean
  onClick?: () => void
}) {
  return (
    <button
      onClick={onClick}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 9,
        padding: '8px 10px',
        borderRadius: 6,
        border: 'none',
        background: 'transparent',
        font: '400 12px var(--font-sans)',
        color: accent ? 'var(--accent)' : 'var(--ink)',
        textAlign: 'left',
      }}
      onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(42,37,30,.04)')}
      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
    >
      {icon}
      <span>{label}</span>
    </button>
  )
}
