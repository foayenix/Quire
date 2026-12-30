import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { PaperIndex, Row } from './explore'
import './overview.css'

type Band = { y: number; weight: number }
type Props = {
  index: PaperIndex
  selected?: string
  onOpen: (row: Row, sourceId?: string) => void
}

function position(i: number, length: number) {
  return (100 * (i + 0.5)) / length
}

// Label only as many endpoints as will fit. The drawing itself always includes every link.
function labels<T extends Band>(all: T[], selected: T | undefined, height: number) {
  const visible: T[] = []
  const gap = (100 * 49) / height
  for (const item of [...all].sort((a, b) =>
    a === selected ? -1 : b === selected ? 1 : b.weight - a.weight,
  )) {
    if (visible.every((v) => Math.abs(v.y - item.y) >= gap)) visible.push(item)
  }
  return visible.sort((a, b) => a.y - b.y)
}

function layout(index: PaperIndex) {
  const sources = [...index.uses]
    .flatMap(([id, rows]) => {
      const ref = index.refs.get(id)
      if (!ref || !rows.length) return []
      const name = ref.authors.split(/,| and | & | et al\b/i, 1)[0] || ref.title
      return [{ id, ref, name, rows, y: 0, weight: rows.length }]
    })
    .sort((a, b) => a.name.localeCompare(b.name) || a.ref.year.localeCompare(b.ref.year))
  const origins = new Map(
    sources.map((s, i) => {
      s.y = position(i, sources.length)
      return [s.id, s] as const
    }),
  )
  const byPage = new Map<number, Row[]>()
  for (const row of index.rows) {
    if (!row.links.some((link) => origins.has(link.sourceId))) continue
    const key = row.block.page ?? 0
    if (!byPage.has(key)) byPage.set(key, [])
    byPage.get(key)!.push(row)
  }
  const pages = [...byPage]
    .sort(([a], [b]) => (a || Infinity) - (b || Infinity))
    .map(([page, rows], i) => ({ page, rows, y: position(i, byPage.size), weight: rows.length }))
  const edges = pages.flatMap(({ rows }, i) =>
    rows.flatMap((row, j) => {
      const end = (100 * (i + 0.1 + (0.8 * (j + 0.5)) / rows.length)) / pages.length
      return row.links.flatMap(({ sourceId }) => {
        const source = origins.get(sourceId)
        if (!source) return []
        return [
          { source, row, path: 'M0,' + source.y + ' C46,' + source.y + ' 54,' + end + ' 100,' + end },
        ]
      })
    }),
  )
  return { sources, pages, edges, origins }
}

export function BoardOverview({ index, selected, onOpen }: Props) {
  const { sources, pages, edges, origins } = useMemo(() => layout(index), [index])
  const start = pages.find((p) => p.rows.some((row) => row.sentence.id === selected))
  const [choice, choose] = useState(start?.page)
  const [hover, preview] = useState<{ row?: Row; source?: string }>()
  const [height, resize] = useState(420)
  const track = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const page = pages.find((p) => p.page === choice) ?? start ?? pages[0]
  const n = pages.indexOf(page)
  const row = page?.rows.find((r) => r.sentence.id === selected) ?? page?.rows[0]
  const active = hover?.row ?? row
  const first = origins.get(active?.links.find((l) => origins.has(l.sourceId))?.sourceId ?? '')
  const lit = edges.filter((e) => (hover?.source ? e.source.id === hover.source : e.row === active))
  const sourceLabels = useMemo(() => labels(sources, first, height), [sources, first, height])
  const pageLabels = useMemo(() => labels(pages, page, height), [pages, page, height])
  // Keep this layer static when a passage is previewed, even with hundreds of references.
  const background = useMemo(
    () => (
      <g className="uo-bundle" strokeOpacity={Math.max(0.055, Math.min(0.5, 5 / Math.sqrt(edges.length)))}>
        {edges.map(({ path }, i) => (
          <path key={i} d={path} />
        ))}
      </g>
    ),
    [edges],
  )
  useLayoutEffect(() => {
    const el = track.current
    if (!el) return
    const observer = new ResizeObserver(() => resize(Math.max(1, el.clientHeight)))
    observer.observe(el)
    return () => observer.disconnect()
  }, [!!page])
  useLayoutEffect(() => {
    const container = list.current
    const item = container?.querySelector<HTMLElement>('[data-current=true]')
    if (container && item) container.scrollTop = item.offsetTop
  }, [page, row])

  if (!page) return <div className="uo-empty">No linked passages yet. Use Trace to link a reference.</div>
  function selectPage(number: number) {
    choose(number)
    preview(undefined)
  }
  return (
    <div className="uo-overview">
      <section className="uo-chart" aria-label="Citation threads by source and PDF page">
        <div className="uo-key">
          <span>Cited sources</span>
          <span>PDF pages</span>
        </div>
        <div className="uo-track" ref={track}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {background}
            <g className="uo-highlight">
              {lit.map(({ path }, i) => (
                <path key={i} d={path} />
              ))}
            </g>
          </svg>
          {pages.map((p) => (
            <span
              aria-hidden="true"
              key={'band-' + p.page}
              className="uo-band"
              data-current={p === page}
              style={{ top: p.y + '%', height: 80 / pages.length + '%' }}
            />
          ))}
          {sourceLabels.map((s) => (
            <button
              type="button"
              key={s.id}
              className="uo-origin"
              style={{ top: s.y + '%' }}
              data-lit={lit.some((e) => e.source === s)}
              aria-label={'Open ' + s.ref.title + ' on the board'}
              title={s.ref.authors + ' · ' + s.ref.year + ' · ' + s.ref.title}
              onMouseEnter={() => preview({ source: s.id })}
              onMouseLeave={() => preview(undefined)}
              onFocus={() => preview({ source: s.id })}
              onBlur={() => preview(undefined)}
              onClick={() => onOpen(s.rows.find((r) => r === row) ?? s.rows[0], s.id)}
            >
              <span>{s.name}</span>
              <small>{s.ref.year}</small>
            </button>
          ))}
          {pageLabels.map((p) => (
            <button
              type="button"
              key={p.page}
              className="uo-page"
              style={{ top: p.y + '%' }}
              aria-label={p.page ? 'Show page ' + p.page : 'Show draft passages'}
              aria-pressed={page === p}
              data-lit={lit.some((e) => (e.row.block.page ?? 0) === p.page)}
              onClick={() => selectPage(p.page)}
            >
              {p.page ? 'p. ' + p.page : 'Draft'}
            </button>
          ))}
        </div>
        <div className="uo-note">
          {sourceLabels.length < sources.length || pageLabels.length < pages.length
            ? 'All links shown. Choose a page to explore its passages.'
            : 'Choose a source to open it or a page to explore its passages.'}
        </div>
      </section>
      <section className="uo-directory" aria-label="Linked passages by page">
        <div className="uo-nav">
          <select
            className="up-field"
            aria-label="Jump to a cited page"
            value={page.page}
            onChange={(e) => selectPage(Number(e.target.value))}
          >
            {pages.map((p) => (
              <option key={p.page} value={p.page}>
                {p.page ? 'Page ' + p.page : 'Draft'} · {p.rows.length}{' '}
                {p.rows.length === 1 ? 'passage' : 'passages'}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={!n}
            aria-label="Previous cited page"
            onClick={() => selectPage(pages[n - 1].page)}
          >
            ←
          </button>
          <button
            type="button"
            disabled={n === pages.length - 1}
            aria-label="Next cited page"
            onClick={() => selectPage(pages[n + 1].page)}
          >
            →
          </button>
        </div>
        <div ref={list} className="uo-rows">
          {page.rows.map((r) => (
            <button
              type="button"
              key={r.sentence.id}
              className="uo-entry"
              data-current={r === row}
              onMouseEnter={() => preview({ row: r })}
              onMouseLeave={() => preview(undefined)}
              onFocus={() => preview({ row: r })}
              onBlur={() => preview(undefined)}
              onClick={() => onOpen(r, r.links.find((l) => origins.has(l.sourceId))?.sourceId)}
            >
              <small>{r.block.kicker || 'Untitled section'}</small>
              <span>{r.sentence.text || 'Edited passage'}</span>
              <small>
                {r.links.length} {r.links.length === 1 ? 'link' : 'links'} · Open on board →
              </small>
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}
