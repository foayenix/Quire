import { useMemo } from 'react'
import { useApp, setUI } from '../store'
import type { ReviewFinding } from '../model/types'
import { ReviewIcon } from '../components/glyphs'
import { dismissFinding } from './runReview'

const NUMBER_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve']

/** Review panel — margin notes from a skeptic. Frame #3d. */
export function ReviewPanel() {
  const app = useApp()
  const findings = app.ui.findings.filter((f) => !f.dismissed)

  const grouped = useMemo(() => {
    const order = ['Claims without support', 'Leaning on one voice', 'Unspent reading']
    const map = new Map<string, ReviewFinding[]>()
    for (const f of findings) {
      const list = map.get(f.category) ?? []
      list.push(f)
      map.set(f.category, list)
    }
    return [...map.entries()].sort(
      (a, b) => (order.indexOf(a[0]) + 100) % 103 - (order.indexOf(b[0]) + 100) % 103,
    )
  }, [findings])

  const n = findings.length
  const countWord = n < NUMBER_WORDS.length ? NUMBER_WORDS[n] : String(n)

  return (
    <div
      style={{
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        width: 440,
        background: 'var(--paper)',
        borderLeft: '1px solid var(--border)',
        boxShadow: 'var(--shadow-panel)',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 30,
      }}
    >
      <div style={{ padding: '22px 26px 16px', borderBottom: '1px solid var(--border-hairline)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
          <ReviewIcon size={15} color="var(--accent)" />
          <span style={{ font: '500 17px var(--font-serif)', color: 'var(--ink)' }}>Review</span>
          <button
            onClick={() => setUI({ panel: null })}
            style={{
              marginLeft: 'auto',
              font: '400 12px var(--font-sans)',
              color: 'var(--ink-faint)',
              background: 'none',
              border: 'none',
              padding: 0,
            }}
          >
            Close ✕
          </button>
        </div>
        <div style={{ font: '400 12px/1.55 var(--font-sans)', color: 'var(--ink-secondary)', marginTop: 6 }}>
          {app.ui.reviewBusy
            ? 'Reading as a skeptical committee member would…'
            : `Read as a skeptical committee member would. ${countWord} note${n === 1 ? '' : 's'}; none of them stop you.`}
        </div>
      </div>

      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '18px 24px',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        {app.ui.reviewBusy && (
          <div style={{ font: '400 12px/1.6 var(--font-sans)', color: 'var(--ink-faint)', padding: '8px 2px' }}>
            Following every thread…
          </div>
        )}
        {!app.ui.reviewBusy && n === 0 && (
          <div style={{ font: '400 12px/1.6 var(--font-sans)', color: 'var(--ink-faint)', padding: '8px 2px' }}>
            Nothing to note — every claim is stitched and every source is spent. Keep going.
          </div>
        )}
        {!app.ui.reviewBusy &&
          grouped.map(([category, items]) => (
            <div key={category} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div
                style={{
                  font: '600 10px var(--font-sans)',
                  letterSpacing: '.16em',
                  textTransform: 'uppercase',
                  color: 'var(--ink-faint)',
                  padding: '10px 2px 0',
                }}
              >
                {category} · {items.length}
              </div>
              {items.map((f) => (
                <FindingCard key={f.id} finding={f} />
              ))}
            </div>
          ))}
      </div>

      <div style={{ padding: '14px 26px 18px', borderTop: '1px solid var(--border-hairline)' }}>
        {app.ui.reviewOllamaDown && !app.ui.reviewBusy && (
          <div style={{ font: '400 11px/1.6 var(--font-sans)', color: 'var(--ink-tertiary)', marginBottom: 10 }}>
            Ollama isn't running, so these notes come straight from the thread graph. Start Ollama and run
            Review again for a closer reading.
          </div>
        )}
        <div style={{ font: '400 11px/1.6 var(--font-sans)', color: 'var(--ink-faint)' }}>
          Review never blocks export. Dismiss any note you disagree with — it won't return unless the canvas
          changes.
        </div>
      </div>
    </div>
  )
}

function FindingCard({ finding }: { finding: ReviewFinding }) {
  return (
    <div
      style={{
        background: 'var(--paper-block)',
        border: '1px solid rgba(42,37,30,.1)',
        borderRadius: 8,
        padding: '11px 14px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
        <span style={{ font: '500 12px var(--font-sans)', color: 'var(--ink)' }}>{finding.title}</span>
        <span style={{ display: 'flex', gap: 10, flex: 'none' }}>
          <button
            onClick={() => setUI({ focusObjectId: finding.objectId })}
            style={{
              font: '500 11px var(--font-sans)',
              color: 'var(--accent)',
              background: 'none',
              border: 'none',
              padding: 0,
            }}
          >
            show
          </button>
          <button
            onClick={() => dismissFinding(finding.id)}
            style={{
              font: '400 11px var(--font-sans)',
              color: 'var(--ink-faint)',
              background: 'none',
              border: 'none',
              padding: 0,
            }}
          >
            dismiss
          </button>
        </span>
      </div>
      {finding.quote && (
        <div style={{ font: 'italic 400 12px/1.55 var(--font-serif)', color: 'var(--ink-secondary)', marginTop: 5 }}>
          {finding.quote}
        </div>
      )}
      <div style={{ font: '400 10.5px/1.55 var(--font-sans)', color: 'var(--ink-faint)', marginTop: 5 }}>
        {finding.observation}
      </div>
    </div>
  )
}
