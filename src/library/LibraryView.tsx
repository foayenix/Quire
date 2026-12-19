import { useEffect, useMemo, useRef, useState } from 'react'
import { SourceDetails } from './SourceDetails'
import { useApp, setUI, getState } from '../store'
import type { Source, Highlight } from '../model/types'
import { highlightCount, sourceStitchCount } from '../model/derive'
import { LogoMarkSmall, SearchIcon } from '../components/glyphs'
import { openReader } from '../reader/openReader'
import { ollamaEmbed } from '../review/ollama'
import { createThesis, deleteThesis, switchThesis } from '../store/persist'

type Filter = 'all' | 'cited' | 'notes' | 'unread'
type Sort = 'opened' | 'highlights' | 'stitches' | 'title'

const SORT_LABEL: Record<Sort, string> = {
  opened: 'Recently opened first',
  highlights: 'Most highlighted first',
  stitches: 'Most stitched first',
  title: 'By title',
}

function relativeOpened(source: Source): string {
  if (source.unread || !source.lastOpenedAt) return 'Unread'
  const days = (Date.now() - source.lastOpenedAt) / (24 * 60 * 60 * 1000)
  if (days < 1) return 'Today'
  if (days < 2) return 'Yesterday'
  if (days < 7) return `${Math.round(days)} days ago`
  if (days < 14) return 'Last week'
  return `${Math.round(days / 7)} weeks ago`
}

function cosine(a: number[], b: number[]): number {
  let dot = 0
  let na = 0
  let nb = 0
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    dot += a[i] * b[i]
    na += a[i] * a[i]
    nb += b[i] * b[i]
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1)
}

/** The Library — a reading ledger, not a file manager. Frame #3e. */
export function LibraryView() {
  const app = useApp()
  const [details, edit] = useState<Source>()
  const query = app.ui.libraryQuery || ''
  const setQuery = (libraryQuery: string) => setUI({ libraryQuery })
  const q = query.trim().toLowerCase()
  const matches = useMemo(() => {
    const map = new Map<string, Highlight>()
    if (q)
      for (const h of app.highlights) {
        if (h.note?.toLowerCase().includes(q) || (!map.has(h.sourceId) && h.text.toLowerCase().includes(q)))
          map.set(h.sourceId, h)
      }
    return map
  }, [q, app.highlights])
  const [filter, setFilter] = useState<Filter>('all')
  const [sort, setSort] = useState<Sort>('opened')
  const [semanticRank, setSemanticRank] = useState<Map<string, number> | null>(null)
  const embedCache = useRef<Map<string, number[]>>(new Map())

  // Esc returns to the canvas (unless an overlay owns it)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const { ui } = getState()
      if (ui.overlay || document.querySelector('.source-details[open]')) return
      setUI({ view: 'canvas' })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const cited = (s: Source) => sourceStitchCount(app, s.id) > 0
  const hasNotes = (s: Source) => app.highlights.some((h) => h.sourceId === s.id && h.note)

  const counts = {
    all: app.sources.length,
    cited: app.sources.filter(cited).length,
    notes: app.sources.filter(hasNotes).length,
    unread: app.sources.filter((s) => s.unread).length,
  }

  // semantic search rides on local embeddings when Ollama is around; keyword
  // search always works. Silence, not errors, when the model is away.
  useEffect(() => {
    let cancelled = false
    setSemanticRank(null)
    const q = query.trim()
    if (q.length < 3) return
    const run = async () => {
      const qv = await ollamaEmbed(q)
      if (!qv || cancelled) return
      const rank = new Map<string, number>()
      for (const s of app.sources) {
        let v = embedCache.current.get(s.id)
        if (!v) {
          const text = `${s.title} — ${s.authors}. ${app.highlights
            .filter((h) => h.sourceId === s.id)
            .slice(0, 6)
            .map((h) => h.text)
            .join(' ')}`
          const emb = await ollamaEmbed(text)
          if (!emb || cancelled) return
          v = emb
          embedCache.current.set(s.id, v)
        }
        rank.set(s.id, cosine(qv, v))
      }
      if (!cancelled) setSemanticRank(rank)
    }
    const t = setTimeout(run, 400)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [query, app.sources, app.highlights])

  const rows = useMemo(() => {
    let list = app.sources.filter((s) =>
      filter === 'all' ? true : filter === 'cited' ? cited(s) : filter === 'notes' ? hasNotes(s) : s.unread,
    )
    const q = query.trim().toLowerCase()
    if (q) {
      const keyword = (s: Source) =>
        s.title.toLowerCase().includes(q) ||
        s.authors.toLowerCase().includes(q) ||
        s.citationKey.toLowerCase().includes(q) ||
        String(s.year).includes(q) ||
        s.doi?.toLowerCase().includes(q) ||
        matches.has(s.id)
      list = list.filter((s) => keyword(s) || (semanticRank?.get(s.id) ?? 0) > 0.55)
    }
    const cmp: Record<Sort, (a: Source, b: Source) => number> = {
      opened: (a, b) => (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0) || Number(!!a.unread) - Number(!!b.unread),
      highlights: (a, b) => highlightCount(app, b.id) - highlightCount(app, a.id),
      stitches: (a, b) => sourceStitchCount(app, b.id) - sourceStitchCount(app, a.id),
      title: (a, b) => a.title.localeCompare(b.title),
    }
    list = [...list].sort(cmp[sort])
    if (q && semanticRank) {
      list = [...list].sort((a, b) => (semanticRank.get(b.id) ?? 0) - (semanticRank.get(a.id) ?? 0))
    }
    return list
  }, [app.sources, app.highlights, app.stitches, filter, query, sort, semanticRank])

  const filterRow = (key: Filter, label: string) => {
    const active = filter === key
    return (
      <button
        key={key}
        aria-pressed={active}
        onClick={() => setFilter(key)}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '8px 11px',
          borderRadius: 7,
          background: active ? 'var(--paper)' : 'transparent',
          border: active ? '1px solid rgba(42,37,30,.1)' : '1px solid transparent',
          textAlign: 'left',
          width: '100%',
        }}
      >
        <span
          style={{
            font: `${active ? 500 : 400} 12.5px var(--font-sans)`,
            color: active ? 'var(--ink)' : 'var(--ink-secondary)',
          }}
        >
          {label}
        </span>
        <span
          style={{
            font: '400 11px var(--font-mono)',
            color: active ? 'var(--ink-secondary)' : 'var(--ink-secondary)',
          }}
        >
          {counts[key]}
        </span>
      </button>
    )
  }

  return (
    <div
      className="tk-library"
      style={{ position: 'relative', height: '100%', background: 'var(--field)', overflow: 'hidden' }}
    >
      {/* top bar */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 52,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 20px',
          borderBottom: '1px solid var(--border-hairline)',
          zIndex: 3,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            aria-label="Back to canvas"
            onClick={() => setUI({ view: 'canvas' })}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              background: 'none',
              border: 'none',
              padding: 0,
            }}
          >
            <LogoMarkSmall />
            <span style={{ font: '500 17px var(--font-serif)', color: 'var(--ink)' }}>Tokasi</span>
          </button>
          <span style={{ width: 1, height: 16, background: 'var(--border)' }} />
          <span style={{ font: '400 12.5px var(--font-sans)', color: 'var(--ink)' }}>Library</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            onClick={() => setUI({ overlay: 'help' })}
            title="Help (⌘/)"
            style={{
              font: '400 12.5px var(--font-sans)',
              color: 'var(--ink-secondary)',
              background: 'none',
              border: 'none',
            }}
          >
            Help
          </button>
          <button
            onClick={() => void createThesis()}
            style={{
              font: '400 12.5px var(--font-sans)',
              color: 'var(--ink-secondary)',
              background: 'none',
              border: 'none',
            }}
          >
            New thesis
          </button>
          <button
            onClick={() => setUI({ overlay: 'import' })}
            style={{
              background: 'var(--accent)',
              color: 'var(--on-accent)',
              borderRadius: 8,
              padding: '8px 15px',
              font: '500 12.5px var(--font-sans)',
              border: 'none',
              boxShadow: 'var(--accent-btn-shadow)',
            }}
          >
            Import source
          </button>
        </div>
      </div>

      <div style={{ position: 'absolute', top: 52, left: 0, right: 0, bottom: 0, display: 'flex' }}>
        {/* left rail */}
        <div
          style={{
            flex: 'none',
            width: 270,
            overflowY: 'auto',
            padding: '30px 26px',
            borderRight: '1px solid var(--border-hairline)',
            display: 'flex',
            flexDirection: 'column',
            gap: 5,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              background: 'var(--paper)',
              border: '1px solid var(--border)',
              borderRadius: 8,
              padding: '8px 12px',
              marginBottom: 16,
            }}
          >
            <SearchIcon size={12} color="var(--ink-secondary)" />
            <input
              aria-label="Search titles, authors, years, DOIs, notes and passages"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search your reading…"
              style={{
                flex: 1,
                border: 'none',
                background: 'transparent',
                outline: 'none',
                font: '400 16px var(--font-sans)',
                minWidth: 0,
                color: 'var(--ink)',
              }}
            />
          </div>
          <div className="library-filters">
            {filterRow('all', 'All sources')}
            {filterRow('cited', 'Cited somewhere')}
            {filterRow('notes', 'With notes')}
            {filterRow('unread', 'Not yet read')}
          </div>
          <details className="library-projects" open={innerWidth > 920}>
            <summary>Theses · {app.theses.length}</summary>
            {[...app.theses]
              .sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0))
              .map((t) => {
                const active = t.id === app.thesis.id
                const title = active ? app.thesis.title : t.title
                return (
                  <ThesisRow
                    key={t.id}
                    title={title.split(' — ')[0] || 'Untitled thesis'}
                    active={active}
                    onOpen={() => void switchThesis(t.id)}
                    onDelete={() => void deleteThesis(t.id)}
                  />
                )
              })}
          </details>
          <div
            className="library-hint"
            style={{ marginTop: 'auto', font: '400 11px/1.6 var(--font-sans)', color: 'var(--ink-secondary)' }}
          >
            Each thesis has its own sources. Choose a thesis to see its library.
          </div>
        </div>

        {/* main */}
        <div
          style={{
            flex: 1,
            minWidth: 0,
            padding: '34px clamp(20px,3vw,52px)',
            display: 'flex',
            flexDirection: 'column',
            overflowY: 'auto',
          }}
        >
          <div
            style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 18 }}
          >
            <span style={{ font: '500 24px var(--font-serif)', color: 'var(--ink)' }}>
              {filter === 'all'
                ? 'All sources'
                : filter === 'cited'
                  ? 'Cited somewhere'
                  : filter === 'notes'
                    ? 'With notes'
                    : 'Not yet read'}
            </span>
            <button
              onClick={() => {
                const order: Sort[] = ['opened', 'highlights', 'stitches', 'title']
                setSort(order[(order.indexOf(sort) + 1) % order.length])
              }}
              style={{
                font: '400 12px var(--font-sans)',
                color: 'var(--ink-secondary)',
                background: 'none',
                border: 'none',
              }}
            >
              {SORT_LABEL[sort]}
            </button>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              padding: '0 68px 9px 14px',
              borderBottom: '1px solid var(--border)',
            }}
          >
            {(['Source', 'Highlights', 'Stitches', 'Opened'] as const).map((h, i) => (
              <span
                key={h}
                style={{
                  flex: i === 0 ? 1 : undefined,
                  width: i === 0 ? undefined : i === 3 ? 98 : 106,
                  font: '600 10px var(--font-sans)',
                  letterSpacing: '.14em',
                  textTransform: 'uppercase',
                  color: 'var(--ink-secondary)',
                  textAlign: i === 0 ? 'left' : 'right',
                }}
              >
                {h}
              </span>
            ))}
          </div>

          {details && <SourceDetails source={details} close={() => edit(undefined)} />}
          {rows.map((s) => (
            <div className="source-row" key={s.id}>
              <LibraryRow
                source={s}
                match={matches.get(s.id)}
                query={q}
                highlights={highlightCount(app, s.id)}
                stitches={sourceStitchCount(app, s.id)}
              />
              <button className="tk-link" aria-label={'Edit details for ' + s.title} onClick={() => edit(s)}>
                Edit
              </button>
            </div>
          ))}

          {rows.length === 0 && (
            <div
              style={{
                font: '400 13px/1.7 var(--font-sans)',
                color: 'var(--ink-secondary)',
                padding: '26px 14px',
              }}
            >
              {app.sources.length ? (
                <>
                  No matching sources.{' '}
                  <button
                    className="tk-btn"
                    onClick={() => {
                      setQuery('')
                      setFilter('all')
                    }}
                  >
                    Clear filters
                  </button>
                </>
              ) : (
                'Import a paper to start your library. You can search your highlights and notes here.'
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/** One thesis on the shelf — click opens it; a quiet × on hover asks once, then removes. */
function ThesisRow({
  title,
  active,
  onOpen,
  onDelete,
}: {
  title: string
  active: boolean
  onOpen: () => void
  onDelete: () => void
}) {
  const [hover, setHover] = useState(false)
  const [confirming, setConfirming] = useState(false)

  if (confirming) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          padding: '8px 11px',
          borderRadius: 7,
          background: 'var(--paper)',
          border: '1px solid rgba(42,37,30,.1)',
        }}
      >
        <span style={{ font: '400 11.5px/1.5 var(--font-sans)', color: 'var(--ink-secondary)' }}>
          Remove "{title}"? Its canvas and stitches go with it.
        </span>
        <div style={{ display: 'flex', gap: 12 }}>
          <button
            onClick={onDelete}
            style={{
              font: '500 11.5px var(--font-sans)',
              color: 'var(--accent)',
              background: 'none',
              border: 'none',
              padding: 0,
            }}
          >
            Remove
          </button>
          <button
            onClick={() => setConfirming(false)}
            style={{
              font: '400 11.5px var(--font-sans)',
              color: 'var(--ink-secondary)',
              background: 'none',
              border: 'none',
              padding: 0,
            }}
          >
            Keep
          </button>
        </div>
      </div>
    )
  }

  return (
    <div
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{ display: 'flex', alignItems: 'center', borderRadius: 7 }}
    >
      <button
        onClick={onOpen}
        style={{
          flex: 1,
          minWidth: 0,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '8px 11px',
          borderRadius: 7,
          background: 'none',
          border: 'none',
          textAlign: 'left',
        }}
      >
        <span
          style={{
            width: 7,
            height: 7,
            borderRadius: 99,
            background: active ? 'var(--accent)' : 'transparent',
            border: active ? 'none' : '1px solid var(--ink-secondary)',
            flex: 'none',
          }}
        />
        <span
          style={{
            font: '400 12.5px var(--font-sans)',
            color: active ? 'var(--ink)' : 'var(--ink-secondary)',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {title}
        </span>
      </button>
      <button
        onClick={() => setConfirming(true)}
        aria-label={`Remove ${title}`}
        title="Remove this thesis"
        style={{
          flex: 'none',
          width: 22,
          background: 'none',
          border: 'none',
          padding: '0 6px 0 0',
          font: '400 13px var(--font-sans)',
          color: 'var(--ink-secondary)',
          visibility: hover ? 'visible' : 'hidden',
        }}
      >
        ×
      </button>
    </div>
  )
}

function excerpt(text: string, q: string) {
  const start = Math.max(0, text.toLowerCase().indexOf(q) - 40)
  const end = start + Math.max(130, q.length + 64)
  return (start ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '')
}
function LibraryRow({
  source,
  highlights,
  stitches,
  match,
  query,
}: {
  source: Source
  match?: Highlight
  query: string
  highlights: number
  stitches: number
}) {
  const [hover, setHover] = useState(false)
  return (
    <button
      onClick={() => openReader(source.id, match?.id)}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        display: 'flex',
        alignItems: 'center',
        padding: '12px 14px',
        minWidth: 0,
        flex: 1,
        border: 'none',
        borderBottom: 'none',
        background: hover ? 'var(--paper)' : 'transparent',
        borderRadius: hover ? 8 : 0,
        width: '100%',
        textAlign: 'left',
      }}
    >
      <span
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: 5,
          minWidth: 0,
          whiteSpace: 'normal',
          overflowWrap: 'anywhere',
        }}
      >
        <span style={{ font: '600 16px/1.35 var(--font-serif)', color: 'var(--ink)' }}>{source.title}</span>
        <span style={{ font: '400 13px var(--font-sans)', color: 'var(--ink-secondary)' }}>
          {[
            source.authors,
            source.year,
            source.unread ? 'Unread' : source.lastPage ? 'p. ' + source.lastPage : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
        {match && (
          <span style={{ font: '400 13px/1.5 var(--font-sans)', color: 'var(--accent)' }}>
            {match.note?.toLowerCase().includes(query) ? 'Note' : 'Passage'} · p. {match.page} —{' '}
            {excerpt(match.note?.toLowerCase().includes(query) ? match.note : match.text, query)}
          </span>
        )}
      </span>
      <span
        style={{
          width: 106,
          font: '400 12px var(--font-mono)',
          color: 'var(--ink-secondary)',
          textAlign: 'right',
          flex: 'none',
        }}
      >
        {highlights}
      </span>
      <span
        style={{
          width: 106,
          font: '400 12px var(--font-mono)',
          color: stitches > 0 ? 'var(--accent)' : 'var(--ink-secondary)',
          textAlign: 'right',
          flex: 'none',
        }}
      >
        {stitches > 0 ? stitches : '—'}
      </span>
      <span
        style={{
          width: 98,
          font: '400 12px var(--font-sans)',
          color: 'var(--ink-secondary)',
          textAlign: 'right',
          flex: 'none',
        }}
      >
        {relativeOpened(source)}
      </span>
    </button>
  )
}
