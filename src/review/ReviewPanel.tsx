import { openDraft } from '../model/work'
import { openReader } from '../reader/openReader'
import { useMemo } from 'react'
import { useApp, setUI } from '../store'
import type { ReviewFinding } from '../model/types'
import { ReviewIcon } from '../components/glyphs'
import { MissingLinks } from '../links/FindLinks'
import { dismissFinding } from './runReview'

const NUMBER_WORDS = [
  'No',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
]

/** Review panel — margin notes from a skeptic. Frame #3d. */
export function ReviewPanel() {
  const app = useApp()
  const findings = app.ui.findings.filter((f) => !f.dismissed)

  const grouped = useMemo(() => {
    const order = ['Edited citations', 'Citation checks', 'Leaning on one voice', 'Unspent reading']
    const map = new Map<string, ReviewFinding[]>()
    for (const f of findings) {
      const list = map.get(f.category) ?? []
      list.push(f)
      map.set(f.category, list)
    }
    return [...map.entries()].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]))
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
        width: 'min(440px,100vw)',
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
              color: 'var(--ink-secondary)',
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
            ? 'Checking citation links…'
            : `${countWord} review prompt${n === 1 ? '' : 's'}. Link checks cannot verify whether a source proves a claim.`}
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
        <MissingLinks />
        {app.ui.reviewBusy && (
          <div
            style={{ font: '400 12px/1.6 var(--font-sans)', color: 'var(--ink-secondary)', padding: '8px 2px' }}
          >
            Following every thread…
          </div>
        )}
        {!app.ui.reviewBusy && n === 0 && (
          <div
            style={{ font: '400 12px/1.6 var(--font-sans)', color: 'var(--ink-secondary)', padding: '8px 2px' }}
          >
            No open prompts for this selection. Check the original sources before submitting.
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
                  color: 'var(--ink-secondary)',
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
        <div style={{ font: '400 13px/1.5 var(--font-sans)', color: 'var(--ink-secondary)' }}>
          These checks look at citation links. Only you can judge whether the source supports your words. Dismissed
          prompts stay hidden while their details are unchanged.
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
        <span style={{ font: '500 14px var(--font-sans)', color: 'var(--ink)' }}>{finding.title}</span>
        <span style={{ display: 'flex', gap: 10, flex: 'none' }}>
          <button
            onClick={() => {
              if (finding.category === 'Edited citations')
                setUI({ panel: null, overlay: 'desk', returnToDesk: { tab: 'Evidence', scroll: 0, filter: '' } })
              else if (finding.objectKind === 'source') openReader(finding.objectId)
              else openDraft(finding.objectId)
            }}
            style={{
              font: '500 13px var(--font-sans)',
              color: 'var(--accent)',
              background: 'none',
              border: 'none',
              padding: 0,
            }}
          >
            {finding.objectKind === 'source' ? 'Read' : 'Review'}
          </button>
          <button
            onClick={() => dismissFinding(finding.id)}
            style={{
              font: '400 13px var(--font-sans)',
              color: 'var(--ink-secondary)',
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
        <div
          style={{ font: 'italic 400 16px/1.45 var(--font-serif)', color: 'var(--ink-secondary)', marginTop: 5 }}
        >
          {finding.quote}
        </div>
      )}
      <div style={{ font: '400 14px/1.55 var(--font-sans)', color: 'var(--ink-secondary)', marginTop: 5 }}>
        {finding.observation}
      </div>
    </div>
  )
}
