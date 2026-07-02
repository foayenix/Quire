import { useEffect, useState } from 'react'
import { useApp, setUI, setState, getState } from '../store'
import type { CitationStyle } from '../model/types'
import { citedSources, footnoteNumbers } from '../model/derive'
import { setAppearance } from '../components/ThemeToggle'

type Pane = 'Citation' | 'Appearance' | 'Canvas' | 'Export defaults'
const PANES: Pane[] = ['Citation', 'Appearance', 'Canvas', 'Export defaults']

/** Settings — left-nav modal; Citation pane with live-preview radio cards. Frame #4f. */
export function SettingsModal() {
  const app = useApp()
  const [pane, setPane] = useState<Pane>('Citation')
  const [pendingStyle, setPendingStyle] = useState<CitationStyle>(app.thesis.citationStyle)

  const close = () => setUI({ overlay: null })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        close()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])

  const footnoteCount = footnoteNumbers(app).size
  const bibCount = citedSources(app).length

  const apply = () => {
    setState({ thesis: { ...getState().thesis, citationStyle: pendingStyle } })
    close()
  }

  return (
    <>
      <div onClick={close} style={{ position: 'absolute', inset: 0, background: 'var(--scrim)', zIndex: 60 }} />
      <div
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%,-50%)',
          width: 920,
          height: 640,
          maxHeight: 'calc(100% - 60px)',
          background: 'var(--paper)',
          border: '1px solid rgba(42,37,30,.15)',
          borderRadius: 12,
          boxShadow: 'var(--shadow-modal)',
          display: 'flex',
          overflow: 'hidden',
          zIndex: 61,
        }}
      >
        {/* left nav */}
        <div
          style={{
            flex: 'none',
            width: 210,
            background: 'var(--field)',
            borderRight: '1px solid var(--border-hairline)',
            padding: '24px 16px',
            display: 'flex',
            flexDirection: 'column',
            gap: 3,
          }}
        >
          <div style={{ font: '500 17px var(--font-serif)', color: 'var(--ink)', padding: '0 10px 14px' }}>
            Settings
          </div>
          {PANES.map((p) => (
            <button
              key={p}
              onClick={() => setPane(p)}
              style={{
                padding: '8px 12px',
                borderRadius: 7,
                background: pane === p ? 'var(--paper)' : 'transparent',
                border: pane === p ? '1px solid rgba(42,37,30,.1)' : '1px solid transparent',
                font: `${pane === p ? 500 : 400} 12.5px var(--font-sans)`,
                color: pane === p ? 'var(--ink)' : 'var(--ink-secondary)',
                textAlign: 'left',
              }}
            >
              {p}
            </button>
          ))}
          <div style={{ marginTop: 'auto', padding: '0 12px', font: '400 10.5px/1.6 var(--font-sans)', color: 'var(--ink-faint)' }}>
            Settings are per thesis; the Library remembers each one's choices.
          </div>
        </div>

        {/* pane */}
        <div style={{ flex: 1, padding: '28px 34px', display: 'flex', flexDirection: 'column', gap: 14, overflowY: 'auto' }}>
          {pane === 'Citation' && (
            <>
              <div>
                <div style={{ font: '500 19px var(--font-serif)', color: 'var(--ink)' }}>Citation style</div>
                <div style={{ font: '400 12px/1.55 var(--font-sans)', color: 'var(--ink-secondary)', marginTop: 4 }}>
                  Changing style re-lays every footnote and the bibliography. Nothing to fix by hand.
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <StyleCard
                  selected={pendingStyle === 'chicago'}
                  onSelect={() => setPendingStyle('chicago')}
                  label="Chicago 17th — notes & bibliography"
                  tag="the humanities default"
                  preview={
                    <>
                      <span style={{ font: '500 10px var(--font-sans)', color: 'var(--accent)' }}>1.&nbsp;</span>
                      Donna Haraway, "Situated Knowledges: The Science Question in Feminism and the Privilege of
                      Partial Perspective," <em>Feminist Studies</em> 14, no. 3 (1988): 581.
                    </>
                  }
                />
                <StyleCard
                  selected={pendingStyle === 'apa'}
                  onSelect={() => setPendingStyle('apa')}
                  label="APA 7th — author–date"
                  preview={<>…a practice of located seeing (Haraway, 1988, p. 581).</>}
                />
                <StyleCard
                  selected={pendingStyle === 'mla'}
                  onSelect={() => setPendingStyle('mla')}
                  label="MLA 9th — parenthetical"
                  preview={<>…a practice of located seeing (Haraway 581).</>}
                />
              </div>
              <div
                style={{
                  marginTop: 'auto',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderTop: '1px solid var(--border-hairline)',
                  paddingTop: 14,
                }}
              >
                <span style={{ font: '400 11.5px var(--font-sans)', color: 'var(--ink-tertiary)' }}>
                  {footnoteCount} footnotes and {bibCount} bibliography entries will re-lay
                </span>
                <button
                  onClick={apply}
                  style={{
                    background: 'var(--accent)',
                    color: 'var(--on-accent)',
                    borderRadius: 8,
                    padding: '8px 16px',
                    font: '500 12.5px var(--font-sans)',
                    border: 'none',
                    boxShadow: 'var(--accent-btn-shadow)',
                  }}
                >
                  Apply
                </button>
              </div>
            </>
          )}

          {pane === 'Appearance' && (
            <>
              <div>
                <div style={{ font: '500 19px var(--font-serif)', color: 'var(--ink)' }}>Appearance</div>
                <div style={{ font: '400 12px/1.55 var(--font-sans)', color: 'var(--ink-secondary)', marginTop: 4 }}>
                  Dark mode is a candlelit study for the Canvas and Reader. The Library stays in daylight.
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <StyleCard
                  selected={app.thesis.appearance !== 'dark'}
                  onSelect={() => setAppearance('light')}
                  label="Scriptorium — warm paper, ink, oxblood thread"
                />
                <StyleCard
                  selected={app.thesis.appearance === 'dark'}
                  onSelect={() => setAppearance('dark')}
                  label="Candlelit study — deep warm charcoal, terracotta thread"
                />
              </div>
            </>
          )}

          {pane === 'Canvas' && (
            <>
              <div>
                <div style={{ font: '500 19px var(--font-serif)', color: 'var(--ink)' }}>Canvas</div>
                <div style={{ font: '400 12px/1.55 var(--font-sans)', color: 'var(--ink-secondary)', marginTop: 4 }}>
                  The field itself. Both take effect immediately.
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <StyleCard
                  selected={app.thesis.canvasGrid !== false}
                  onSelect={() =>
                    setState({ thesis: { ...getState().thesis, canvasGrid: !(getState().thesis.canvasGrid !== false) } })
                  }
                  label="Dot grid"
                  tag={app.thesis.canvasGrid !== false ? 'shown' : 'hidden'}
                />
                <StyleCard
                  selected={!!app.thesis.canvasSnap}
                  onSelect={() => setState({ thesis: { ...getState().thesis, canvasSnap: !getState().thesis.canvasSnap } })}
                  label="Snap cards to the grid while dragging"
                  tag={app.thesis.canvasSnap ? 'on' : 'off'}
                />
              </div>
            </>
          )}

          {pane === 'Export defaults' && (
            <>
              <div>
                <div style={{ font: '500 19px var(--font-serif)', color: 'var(--ink)' }}>Export defaults</div>
                <div style={{ font: '400 12px/1.55 var(--font-sans)', color: 'var(--ink-secondary)', marginTop: 4 }}>
                  The format the Export popover starts on.
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {(['docx', 'latex', 'pdf'] as const).map((f) => (
                  <StyleCard
                    key={f}
                    selected={(app.thesis.exportFormat ?? 'docx') === f}
                    onSelect={() => setState({ thesis: { ...getState().thesis, exportFormat: f } })}
                    label={f === 'docx' ? '.docx — Word manuscript' : f === 'latex' ? 'LaTeX — article source' : 'PDF — bound copy (arriving later)'}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </>
  )
}

function StyleCard({
  selected,
  onSelect,
  label,
  tag,
  preview,
}: {
  selected: boolean
  onSelect: () => void
  label: string
  tag?: string
  preview?: React.ReactNode
}) {
  return (
    <button
      onClick={onSelect}
      style={{
        border: selected ? '1.5px solid var(--accent)' : '1px solid var(--border)',
        borderRadius: 10,
        background: 'var(--paper-block)',
        padding: '14px 18px',
        boxShadow: selected ? '0 0 0 3px rgba(var(--accent-rgb),.1)' : 'none',
        textAlign: 'left',
        width: '100%',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
        <span
          style={{
            width: 14,
            height: 14,
            borderRadius: 99,
            border: selected ? '1.5px solid var(--accent)' : '1.5px solid rgba(42,37,30,.3)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flex: 'none',
          }}
        >
          {selected && <span style={{ width: 7, height: 7, borderRadius: 99, background: 'var(--accent)' }} />}
        </span>
        <span style={{ font: `${selected ? 500 : 400} 13.5px var(--font-sans)`, color: 'var(--ink)' }}>{label}</span>
        {tag && (
          <span style={{ marginLeft: 'auto', font: '400 10.5px var(--font-sans)', color: 'var(--ink-tertiary)' }}>
            {tag}
          </span>
        )}
      </div>
      {preview && (
        <div
          style={{
            font: '400 12.5px/1.6 var(--font-serif)',
            color: selected ? 'var(--quote-ink)' : 'var(--ink-tertiary)',
            marginTop: 10,
            borderTop: '1px dashed rgba(42,37,30,.12)',
            paddingTop: 10,
          }}
        >
          {preview}
        </div>
      )}
    </button>
  )
}
