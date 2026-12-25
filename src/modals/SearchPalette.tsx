import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useApp, setUI, getState } from '../store'
import { SearchIcon } from '../components/glyphs'
import { clock } from '../voice/VoiceNotes'
import { MicIcon } from '../components/glyphs'
import { blockWordCount } from '../model/derive'
import { openReader } from '../reader/openReader'

interface Result {
  key: string
  group: 'Blocks' | 'Highlights' | 'Voice notes' | 'Sources'
  render: (active: boolean) => ReactNode
  open: () => void
  showOnCanvas: () => void
}

function mark(text: string, q: string): ReactNode {
  const idx = text.toLowerCase().indexOf(q.toLowerCase())
  if (idx < 0 || !q) return text
  return (
    <>
      {text.slice(0, idx)}
      <span style={{ background: 'var(--hl-text)' }}>{text.slice(idx, idx + q.length)}</span>
      {text.slice(idx + q.length)}
    </>
  )
}

function snippet(text: string, q: string, span = 34): string {
  const idx = text.toLowerCase().indexOf(q.toLowerCase())
  if (idx < 0) return text.slice(0, span * 2)
  const start = Math.max(0, idx - span)
  const end = Math.min(text.length, idx + q.length + span)
  return `${start > 0 ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`
}

/** ⌘K search — scrim + centered palette, grouped results. Frame #4e. */
export function SearchPalette() {
  const app = useApp()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const close = () => setUI({ overlay: null })

  const results = useMemo<Result[]>(() => {
    const q = query.trim()
    if (!q) return []
    const ql = q.toLowerCase()
    const out: Result[] = []
    const focusCanvas = (id: string) => {
      setUI({ overlay: null, view: 'canvas', focusObjectId: id })
    }

    for (const block of app.blocks) {
      if (block.reserved) continue
      const body = block.sentences.map((s) => s.text).join('')
      const inKicker = block.kicker.toLowerCase().includes(ql)
      const inBody = body.toLowerCase().includes(ql)
      if (!inKicker && !inBody) continue
      const [no, title] = block.kicker.split(' — ')
      const stitches = app.stitches.filter((st) => st.blockId === block.id).length
      out.push({
        key: `b-${block.id}`,
        group: 'Blocks',
        open: () => focusCanvas(block.id),
        showOnCanvas: () => focusCanvas(block.id),
        render: () => (
          <>
            <span style={{ font: '400 10.5px var(--font-mono)', color: inKicker ? 'var(--accent)' : 'var(--ink-faint)' }}>
              {no}
            </span>
            <span style={{ font: `${inKicker ? 500 : 400} 13.5px var(--font-serif)`, color: 'var(--ink)' }}>
              {inKicker ? mark(title ?? no, q) : <>“{mark(snippet(body, q), q)}”</>}
            </span>
            <span style={{ marginLeft: 'auto', font: '400 10.5px var(--font-sans)', color: 'var(--ink-tertiary)', flex: 'none' }}>
              {inKicker ? `${blockWordCount(block)} words · ${stitches} stitch${stitches === 1 ? '' : 'es'}` : 'in body text'}
            </span>
          </>
        ),
      })
    }

    for (const h of app.highlights) {
      const match=h.note?.toLowerCase().includes(ql)?h.note:h.text
      if (!match.toLowerCase().includes(ql)) continue
      const source = app.sources.find((s) => s.id === h.sourceId)
      const stitched = app.stitches.some((st) => st.highlightId === h.id)
      out.push({
        key: `h-${h.id}`,
        group: 'Highlights',
        open: () => {
          setUI({ overlay: null })
          openReader(h.sourceId, h.id)
        },
        showOnCanvas: () => focusCanvas(h.sourceId),
        render: () => (
          <>
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: 2,
                background: 'var(--hl-swatch)',
                border: '1px solid rgba(42,37,30,.15)',
                flex: 'none',
              }}
            />
            <span style={{ font: 'italic 400 13px var(--font-serif)', color: 'var(--quote-ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              “{mark(snippet(match, q), q)}”
            </span>
            <span style={{ marginLeft: 'auto', font: '400 10.5px var(--font-sans)', color: 'var(--ink-tertiary)', flex: 'none' }}>
              {source?.authors} {source?.year} · p. {h.page}
              {stitched ? '' : ' · unspent'}
            </span>
          </>
        ),
      })
    }

    for (const v of app.voiceNotes) {
      if (!v.text.toLowerCase().includes(ql)) continue
      const open = () => setUI({ overlay: 'voice', voiceFocus: v.id })
      out.push({
        key: `v-${v.id}`,
        group: 'Voice notes',
        open,
        showOnCanvas: () => (v.position ? focusCanvas(v.id) : open()),
        render: () => (
          <>
            <MicIcon size={12} color="var(--accent)" />
            <span style={{ font: '400 13px var(--font-serif)', color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {mark(snippet(v.text, q), q)}
            </span>
            <span style={{ marginLeft: 'auto', font: '400 10.5px var(--font-sans)', color: 'var(--ink-tertiary)', flex: 'none' }}>
              {clock(v.seconds)}
            </span>
          </>
        ),
      })
    }

    for (const s of app.sources) {
      if (!s.title.toLowerCase().includes(ql) && !s.authors.toLowerCase().includes(ql) && !s.citationKey.toLowerCase().includes(ql))
        continue
      const hl = app.highlights.filter((h) => h.sourceId === s.id).length
      const cited = new Set(app.stitches.filter((st) => st.sourceId === s.id && st.highlightId).map((st) => st.highlightId)).size
      out.push({
        key: `s-${s.id}`,
        group: 'Sources',
        open: () => {
          setUI({ overlay: null })
          openReader(s.id)
        },
        showOnCanvas: () => focusCanvas(s.id),
        render: () => (
          <>
            <span style={{ font: '400 10.5px var(--font-mono)', color: 'var(--ink-faint)' }}>{s.citationKey}</span>
            <span style={{ font: '400 13.5px var(--font-serif)', color: 'var(--ink)' }}>{mark(s.title, q)}</span>
            <span style={{ marginLeft: 'auto', font: '400 10.5px var(--font-sans)', color: 'var(--ink-tertiary)', flex: 'none' }}>
              {hl} highlight{hl === 1 ? '' : 's'}
              {cited > 0 ? ` · ${cited} cited` : ''}
            </span>
          </>
        ),
      })
    }
    return out.slice(0, 12)
  }, [query, app.blocks, app.highlights, app.sources, app.stitches, app.voiceNotes])

  useEffect(() => setActive(0), [query])
  useEffect(() => inputRef.current?.focus(), [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        close()
        e.preventDefault()
        e.stopPropagation()
      } else if (e.key === 'ArrowDown') {
        setActive((a) => Math.min(a + 1, results.length - 1))
        e.preventDefault()
      } else if (e.key === 'ArrowUp') {
        setActive((a) => Math.max(a - 1, 0))
        e.preventDefault()
      } else if (e.key === 'Enter') {
        const r = results[active]
        if (r) (e.metaKey || e.ctrlKey ? r.showOnCanvas : r.open)()
        e.preventDefault()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [results, active])

  let lastGroup: string | null = null

  return (
    <>
      <div onClick={close} style={{ position: 'absolute', inset: 0, background: 'var(--scrim)', zIndex: 60 }} />
      <div
        style={{
          position: 'absolute',
          top: 170,
          left: '50%',
          transform: 'translateX(-50%)',
          width: 660,
          background: 'var(--paper)',
          border: '1px solid rgba(42,37,30,.15)',
          borderRadius: 12,
          boxShadow: 'var(--shadow-modal)',
          overflow: 'hidden',
          zIndex: 61,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '16px 20px',
            borderBottom: '1px solid var(--border-hairline)',
          }}
        >
          <SearchIcon size={15} color="var(--ink-tertiary)" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search blocks, highlights, and sources…"
            style={{
              flex: 1,
              border: 'none',
              background: 'transparent',
              outline: 'none',
              font: '400 16px var(--font-serif)',
              color: 'var(--ink)',
            }}
          />
          <span
            style={{
              font: '400 10.5px var(--font-mono)',
              color: 'var(--ink-faint)',
              border: '1px solid rgba(42,37,30,.15)',
              borderRadius: 5,
              padding: '2px 6px',
            }}
          >
            esc
          </span>
        </div>

        <div style={{ padding: '8px 0', maxHeight: 480, overflowY: 'auto' }}>
          {query.trim() && results.length === 0 && (
            <div style={{ padding: '18px 20px', font: '400 12.5px/1.6 var(--font-sans)', color: 'var(--ink-faint)' }}>
              Nothing holds that phrase yet — it may still be waiting in a PDF you haven't marked.
            </div>
          )}
          {results.map((r, i) => {
            const header = r.group !== lastGroup ? r.group : null
            lastGroup = r.group
            return (
              <div key={r.key}>
                {header && (
                  <div
                    style={{
                      font: '600 10px var(--font-sans)',
                      letterSpacing: '.16em',
                      textTransform: 'uppercase',
                      color: 'var(--ink-faint)',
                      padding: '8px 20px 4px',
                    }}
                  >
                    {header}
                  </div>
                )}
                <div
                  onClick={() => r.open()}
                  onMouseEnter={() => setActive(i)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 11,
                    padding: '10px 20px',
                    background: i === active ? 'rgba(var(--accent-rgb),.07)' : 'transparent',
                    cursor: 'pointer',
                  }}
                >
                  {r.render(i === active)}
                </div>
              </div>
            )
          })}
        </div>

        <div
          style={{
            padding: '10px 20px',
            borderTop: '1px solid var(--border-hairline)',
            display: 'flex',
            gap: 16,
          }}
        >
          {[
            ['↑↓', 'move'],
            ['↵', 'open'],
            ['⌘↵', 'show on canvas'],
          ].map(([k, label]) => (
            <span key={k} style={{ font: '400 10.5px var(--font-sans)', color: 'var(--ink-tertiary)' }}>
              <span style={{ fontFamily: 'var(--font-mono)' }}>{k}</span> {label}
            </span>
          ))}
        </div>
      </div>
    </>
  )
}

/** Global ⌘K binding — installs once at App level. */
export function useSearchShortcut() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if(getState().ui.onboardingStep===1||getState().ui.editingBlockId||getState().ui.overlay==='vault')return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        const { ui } = getState()
        setUI({ overlay: ui.overlay === 'search' ? null : 'search' })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
