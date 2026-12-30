import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { SourceDetails } from '../library/SourceDetails'
import { SavedIndicator } from '../canvas/SavedIndicator'
import { LogoMarkSmall } from '../components/glyphs'
import { openDraft } from '../model/work'
import type { BoardLayout, Source, Stitch } from '../model/types'
import { newId, setState, setUI, useApp } from '../store'
import { anchored } from './anchors'
import { ArgumentMap } from './ArgumentMap'
import { Board } from './Board'
import { EvidenceCheck } from './EvidenceCheck'
import { indexPaper, keyOf, needsReview, type Row, type PaperIndex } from './explore'

type Tab = 'Board' | 'Trace' | 'Sources' | 'Argument map'
const tabs: Tab[] = ['Board', 'Trace', 'Sources', 'Argument map']
const pageSize = 36

export function Explorer({ start, close }: { start: () => void; close: () => void }) {
  const a = useApp()
  const index = useMemo(() => indexPaper(a.blocks, a.stitches, a.sources), [a.blocks, a.stitches, a.sources])
  const { rows, refs, uses } = index
  const original = a.thesis.unpick!
  const sources = a.sources.filter((s) => s.id !== original.sourceId)
  const initial =
    rows.find((r) => r.sentence.id === a.ui.unpickTarget) ?? rows.find((r) => r.links.length) ?? rows[0]
  const [tab, view] = useState<Tab>(a.ui.unpickTarget ? 'Trace' : 'Board')
  const [boardInitial, setInitial] = useState<BoardLayout | undefined>(original.board)
  const [boardRow, setRow] = useState<Row>()
  const [query, search] = useState('')
  const [filter, choose] = useState('All sentences')
  const [focus, pick] = useState(initial?.sentence.id)
  const [sourceId, select] = useState(initial?.links[0]?.sourceId ?? sources[0]?.id)
  const [page, go] = useState(Math.floor(Math.max(0, rows.indexOf(initial)) / pageSize))
  const [mobileDetail, detail] = useState(!!a.ui.unpickTarget && innerWidth <= 820)
  const pane = useRef<HTMLDivElement>(null)
  const sidebar = useRef<HTMLElement>(null)
  const needle = query.trim().toLowerCase()
  const reviewCount = rows.filter(needsReview).length
  const visible = rows.filter(
    (r) =>
      (filter === 'All sentences' ||
        (filter === 'Cited' && r.links.length) ||
        (filter === 'To review' && needsReview(r)) ||
        (filter === 'Checked' && r.links.some((st) => st.check)) ||
        (filter === 'No link' && !r.links.length)) &&
      (!needle ||
        [r.block.kicker, r.sentence.text, r.sentence.extraction?.original]
          .join(' ')
          .toLowerCase()
          .includes(needle)),
  )
  const shown = sources.filter(
    (s) =>
      !needle ||
      [keyOf(s), s.title, s.authors, s.year, s.reference?.raw, s.doi]
        .join(' ')
        .toLowerCase()
        .includes(needle),
  )
  const traceTab = tab === 'Trace'
  const count = traceTab ? visible.length : shown.length
  const currentPage = Math.max(0, Math.min(page, Math.ceil(count / pageSize) - 1))
  const offset = currentPage * pageSize
  const list = visible.slice(offset, offset + pageSize)
  const library = shown.slice(offset, offset + pageSize)
  const active = list.find((r) => r.sentence.id === focus) ?? list[0]
  const link = active?.links.find((st) => st.sourceId === sourceId) ?? active?.links[0]
  const src = traceTab
    ? refs.get(link?.sourceId ?? '')
    : (library.find((s) => s.id === sourceId) ?? library[0])
  const selected = traceTab ? active?.sentence.id : src?.id
  useLayoutEffect(() => {
    pane.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'center' })
    sidebar.current?.scrollTo(0, 0)
  }, [selected, currentPage, tab, mobileDetail])
  function change(t: Tab) {
    if (t === 'Board') {
      const chosen = traceTab ? active : src && uses.get(src.id)?.[0]
      if (chosen?.links.length) {
        setInitial({ ...original.board, sentenceId: chosen.sentence.id, sourceId: src?.id })
      }
    }
    view(t)
    search('')
    choose('All sentences')
    go(0)
    detail(false)
    pane.current?.scrollTo(0, 0)
  }
  function trace(r: Row, id?: string) {
    change('Trace')
    pick(r.sentence.id)
    select(id ?? r.links[0]?.sourceId)
    go(Math.floor(rows.indexOf(r) / pageSize))
    detail(true)
  }
  function reverse(id: string) {
    change('Sources')
    select(id)
    go(Math.max(0, Math.floor(sources.findIndex((s) => s.id === id) / pageSize)))
    detail(true)
  }
  function originalPage(row?: Row) {
    const paper = refs.get(original.sourceId)
    if (!paper?.fileId) return
    setState({ sources: a.sources.map((s) => (s === paper ? { ...s, lastPage: row?.block.page ?? 1 } : s)) })
    setUI({
      overlay: null,
      readerSourceId: paper.id,
      readerHighlightId: null,
      view: 'reader',
      returnToDesk: undefined,
      returnToUnpick: true,
      unpickTarget: row?.sentence.id,
    })
  }
  const context = tab === 'Board' ? boardRow : active
  function showCanvas() {
    if (!context || (!traceTab && tab !== 'Board')) return close()
    const { position, width } = context.block
    const zoom = Math.max(0.35, Math.min(1, (innerWidth - 44) / (355 + width)))
    const viewport = {
      zoom,
      x: Math.max(16, (innerWidth - 775 * zoom) / 2) + (355 - position.x) * zoom,
      y: 115 - position.y * zoom,
    }
    setState({ thesis: { ...a.thesis, viewport } })
    setUI({ zoom, overlay: null, view: 'canvas', focusMode: false, unpickTarget: context.sentence.id })
  }
  return (
    <section className="up-shell">
      <header className="up-head">
        <div className="up-brand">
          <LogoMarkSmall />
          <span>Unpick</span>
        </div>
        <div className="up-title">{a.thesis.title}</div>
        <SavedIndicator />
        <button className="tk-link" onClick={start}>
          New paper
        </button>
        <button className="tk-btn" onClick={() => openDraft(context?.block.id || '')}>
          Manuscript
        </button>
        <button className="tk-btn" onClick={showCanvas}>
          Canvas
        </button>
      </header>
      <nav className="up-tabs" aria-label="Unpick views">
        {tabs.map((t) => (
          <button key={t} aria-pressed={t === tab} onClick={() => change(t)}>
            {t}
            {t === 'Sources' ? ' · ' + sources.length : ''}
          </button>
        ))}
        <button
          className="up-original"
          disabled={!refs.get(original.sourceId)?.fileId}
          onClick={() => originalPage(tab === 'Board' ? boardRow : undefined)}
        >
          Original PDF ↗
        </button>
      </nav>
      {tab === 'Board' ? (
        <Board
          index={index}
          initial={boardInitial}
          trace={trace}
          reverse={reverse}
          original={refs.get(original.sourceId)?.fileId ? originalPage : undefined}
          persist={(board) => setState({ thesis: { ...a.thesis, unpick: { ...original, board } } })}
          onContext={setRow}
        />
      ) : tab === 'Argument map' ? (
        <ArgumentMap index={index} trace={trace} reverse={reverse} />
      ) : (
        <div className={'up-grid' + (mobileDetail ? ' up-detail' : '')}>
          <div className="up-main">
            <div className="up-tools">
              <input
                className="up-field"
                type="search"
                aria-label={traceTab ? 'Search paper' : 'Find reference'}
                placeholder={traceTab ? 'Find a phrase or citation…' : 'Find a title, author or DOI…'}
                value={query}
                onChange={(e) => {
                  search(e.target.value)
                  go(0)
                }}
              />
              {traceTab && (
                <select
                  className="up-field"
                  value={filter}
                  aria-label="Sentence filter"
                  onChange={(e) => {
                    choose(e.target.value)
                    go(0)
                  }}
                >
                  {['All sentences', 'Cited', 'To review', 'Checked', 'No link'].map((f) => (
                    <option key={f} value={f}>
                      {f}
                      {f === 'To review' ? ' · ' + reviewCount : ''}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div className="up-read" ref={pane}>
              {traceTab && currentPage === 0 && !query && filter === 'All sentences' && (
                <details className="up-notes">
                  <summary>
                    {a.blocks.length} blocks · {a.stitches.length} links · Import notes
                  </summary>
                  <p>
                    Grouped citations stay together. Section roles and clause matches are suggestions. Review
                    the extracted text against the PDF before exporting.
                  </p>
                  {original.warnings.map((w, i) => (
                    <p key={i}>{w}</p>
                  ))}
                </details>
              )}
              {!count && <p>No matches in this view.</p>}
              {traceTab
                ? list.map((r, i) => {
                    const { block, sentence, links } = r
                    const parts = anchored(sentence, links)
                    const showHeading = !i || list[i - 1].block.kicker !== block.kicker
                    return (
                      <div className="up-item" key={sentence.id}>
                        {showHeading && <h2>{block.kicker || 'Untitled section'}</h2>}
                        <button
                          className="up-sentence"
                          aria-current={r === active}
                          onClick={(event) => {
                            const marker = (event.target as HTMLElement).closest<HTMLElement>(
                              '[data-unpick-source]',
                            )
                            pick(sentence.id)
                            select(marker?.dataset.unpickSource ?? links[0]?.sourceId)
                            detail(true)
                          }}
                        >
                          <span>
                            {parts
                              ? parts.map((part, k) => (
                                  <span key={k}>
                                    {part.text}
                                    {part.marker && (
                                      <span
                                        className="up-marker"
                                        data-unpick-source={part.refs[0]?.sourceId}
                                        data-active={r === active && part.refs.includes(link)}
                                      >
                                        {part.marker}
                                      </span>
                                    )}
                                  </span>
                                ))
                              : sentence.text}
                            {!parts && links.length > 0 && (
                              <sup>
                                {links
                                  .map((st) => refs.get(st.sourceId))
                                  .filter((s): s is Source => !!s)
                                  .map((s) => '[' + keyOf(s) + ']')
                                  .join(' ')}
                              </sup>
                            )}
                            {needsReview(r) && <span className="up-tag">Review</span>}
                            {links.some((st) => st.check) && <span className="up-tag">Checked</span>}
                          </span>
                          <span className="up-page">{block.page ? 'p. ' + block.page : 'Draft'}</span>
                        </button>
                      </div>
                    )
                  })
                : library.map((s) => (
                    <button
                      key={s.id}
                      className="up-listing"
                      aria-current={s === src}
                      onClick={() => {
                        select(s.id)
                        detail(true)
                      }}
                    >
                      <span>
                        [{keyOf(s)}] · {s.authors} · {s.year}
                      </span>
                      <strong>{s.title}</strong>
                      <span>{uses.get(s.id)?.length ?? 0} linked sentences →</span>
                    </button>
                  ))}
            </div>
            <div className="up-pages">
              <button
                disabled={!currentPage}
                className="tk-link"
                onClick={() => {
                  go(currentPage - 1)
                  pane.current?.scrollTo(0, 0)
                }}
              >
                ← Previous
              </button>
              <span>
                {count ? offset + 1 : 0}–{Math.min(offset + pageSize, count)} of {count}{' '}
                {traceTab ? 'sentences' : 'sources'}
              </span>
              <button
                disabled={offset + pageSize >= count}
                className="tk-link"
                onClick={() => {
                  go(currentPage + 1)
                  pane.current?.scrollTo(0, 0)
                }}
              >
                Next →
              </button>
            </div>
          </div>
          <aside className="up-aside" ref={sidebar}>
            <button className="tk-link up-back" onClick={() => detail(false)}>
              ← {traceTab ? 'All sentences' : 'All sources'}
            </button>
            {traceTab
              ? active && (
                  <Inspector
                    key={active.sentence.id}
                    row={active}
                    index={index}
                    link={link}
                    src={src}
                    select={select}
                    reverse={reverse}
                    openPDF={refs.get(original.sourceId)?.fileId ? () => originalPage(active) : undefined}
                  />
                )
              : src && (
                  <>
                    <div className="up-eyebrow">Reverse trace · [{keyOf(src)}]</div>
                    <h2>{src.title}</h2>
                    <p>{src.reference?.raw || src.authors + ' · ' + src.year}</p>
                    <h3>{uses.get(src.id)?.length ?? 0} linked sentences</h3>
                    {(uses.get(src.id) ?? []).map((r) => (
                      <button className="up-listing" key={r.sentence.id} onClick={() => trace(r, src.id)}>
                        <span>
                          {r.block.kicker} {r.block.page ? '· p. ' + r.block.page : ''}
                        </span>
                        {r.sentence.text}
                        <span>Trace sentence →</span>
                      </button>
                    ))}
                    {!uses.has(src.id) && (
                      <p>No matching citation found. You can link a sentence manually in Trace.</p>
                    )}
                  </>
                )}
          </aside>
        </div>
      )}
    </section>
  )
}

interface InspectorProps {
  row: Row
  index: PaperIndex
  link?: Stitch
  src?: Source
  select: (id: string) => void
  reverse: (id: string) => void
  openPDF?: () => void
}

function Inspector({ row, index, link, src, select, reverse, openPDF }: InspectorProps) {
  const { block, sentence, links } = row
  const a = useApp()
  const [candidate, match] = useState('')
  const [removing, remove] = useState('')
  const [editing, edit] = useState(false)
  const parts = anchored(sentence, links)
  const original = sentence.extraction?.original
  const clause = link?.origin?.inferred
  const start = clause && !link?.reviewText ? sentence.text.indexOf(clause) : -1
  function add() {
    if (!candidate || links.some((s) => s.sourceId === candidate)) return
    const marker = sentence.extraction?.unmatched
    const text =
      marker?.length === 1 && sentence.text.split(marker[0]).length === 2
        ? sentence.text
            .replace(marker[0], '')
            .replace(/ +([.,;:!?])/g, '$1')
            .replace(/ {2,}/g, ' ')
        : sentence.text
    const update = marker?.length === 1 && text.trim() && text !== sentence.text
    setState({
      stitches: [
        ...a.stitches,
        {
          id: newId('st'),
          sentenceId: sentence.id,
          blockId: block.id,
          sourceId: candidate,
          createdAt: Date.now(),
          type: 'cites',
        },
      ],
      ...(update
        ? {
            blocks: a.blocks.map((b) =>
              b !== block
                ? b
                : {
                    ...b,
                    sentences: b.sentences.map((s) =>
                      s !== sentence ? s : { ...s, text, extraction: { original: original!, unmatched: [] } },
                    ),
                  },
            ),
          }
        : {}),
    })
    select(candidate)
    match('')
  }
  return (
    <>
      <div className="up-meta up-row">
        <span className="up-eyebrow">Sentence</span>
        {openPDF && (
          <button className="tk-link" onClick={openPDF}>
            Open PDF{block.page ? ' p. ' + block.page : ''} ↗
          </button>
        )}
        <button
          className="tk-link"
          onClick={() => {
            setUI({ unpickTarget: sentence.id })
            openDraft(block.id)
          }}
        >
          Edit block
        </button>
        <button
          className="tk-link"
          onClick={() =>
            setUI({
              overlay: null,
              view: 'canvas',
              focusObjectId: block.id,
              focusMode: false,
              unpickTarget: sentence.id,
            })
          }
        >
          On canvas
        </button>
      </div>
      <blockquote className="up-claim">
        {start < 0 && original && link?.origin && parts ? (
          parts.map((part, k) => (
            <span key={k}>
              {part.text}
              {part.refs.includes(link) ? <mark>{part.marker}</mark> : part.marker}
            </span>
          ))
        ) : start >= 0 && clause ? (
          <>
            {sentence.text.slice(0, start)}
            <mark>{clause}</mark>
            {sentence.text.slice(start + clause.length)}
          </>
        ) : (
          sentence.text || 'Removed sentence'
        )}
      </blockquote>
      {start >= 0 && <div className="up-meta">Suggested clause · matching title words</div>}
      {original && (
        <details className="up-notes">
          <summary>Original wording and citations</summary>
          <p>{original}</p>
        </details>
      )}
      {!!sentence.extraction?.unmatched.length && (
        <div className="up-warning">
          Unresolved · {sentence.extraction.unmatched.join(' ')}. Check the original group before editing.
        </div>
      )}
      {links.length > 0 && (
        <div className="up-thread">
          <span />{' '}
          <svg width="62" height="40" viewBox="0 0 62 40" aria-hidden="true">
            <path d="M6 1 C6 29 55 9 55 37" stroke="currentColor" fill="none" strokeWidth="1.5" />
            <circle cx="6" cy="3" r="3" fill="currentColor" />
            <circle cx="55" cy="37" r="3" fill="currentColor" />
          </svg>
          <span>
            {links.length} {links.length === 1 ? 'source' : 'sources'}
          </span>
        </div>
      )}
      {links.length > 1 && (
        <div className="up-row">
          {links.map((st) => {
            const source = index.refs.get(st.sourceId)
            return (
              source && (
                <button
                  className="tk-btn"
                  key={st.id}
                  aria-pressed={st === link}
                  onClick={() => {
                    select(source.id)
                    remove('')
                  }}
                >
                  [{keyOf(source)}]
                </button>
              )
            )
          })}
        </div>
      )}
      {link && src ? (
        <section className="up-source q-source-card">
          <div className="up-eyebrow">
            {link.reviewText
              ? 'Edited · check link'
              : link.origin
                ? 'Cited · ' + link.origin.marker
                : 'Manually linked'}
            {link.reviewText || link.origin?.marker !== '[' + keyOf(src) + ']'
              ? ' · [' + keyOf(src) + ']'
              : ''}
          </div>
          <h3>{src.title}</h3>
          <p>
            {src.authors} · {src.year}
          </p>
          {src.reference && (
            <details className="up-notes">
              <summary>Bibliography entry</summary>
              {src.reference.raw}
            </details>
          )}
          <div className="up-row up-source-actions">
            <button className="tk-link" onClick={() => reverse(src.id)}>
              Reverse trace · {index.uses.get(src.id)?.length}{' '}
              {index.uses.get(src.id)?.length === 1 ? 'sentence' : 'sentences'} →
            </button>
            <button className="tk-link" onClick={() => edit(true)}>
              Edit source
            </button>
          </div>
          {editing && <SourceDetails source={src} close={() => edit(false)} />}
          {link.reviewText && (
            <div className="up-warning">
              <p>Before · {link.reviewText}</p>
              <button
                className="tk-btn"
                disabled={!sentence.text.trim()}
                onClick={() =>
                  setState({
                    stitches: a.stitches.map((st) =>
                      st === link ? { ...st, reviewText: undefined, origin: undefined } : st,
                    ),
                  })
                }
              >
                Confirm link
              </button>
            </div>
          )}
          <EvidenceCheck stitch={link} sentence={sentence} source={src} />
          {removing === link.id ? (
            <div className="up-row">
              <button
                className="tk-btn"
                onClick={() => {
                  setState({ stitches: a.stitches.filter((s) => s !== link) })
                  remove('')
                }}
              >
                Confirm unlink
              </button>
              <button className="tk-link" onClick={() => remove('')}>
                Cancel
              </button>
            </div>
          ) : (
            <button className="tk-link" onClick={() => remove(link.id)}>
              Unlink this reference
            </button>
          )}
        </section>
      ) : (
        <p>No source linked to this sentence. Check the original before adding one.</p>
      )}
      <details className="up-notes">
        <summary>Link a reference manually</summary>
        <select
          className="up-field"
          value={candidate}
          aria-label="Reference to link"
          onChange={(e) => match(e.target.value)}
        >
          <option value="">Choose a reference…</option>
          {a.sources
            .filter((s) => s.id !== a.thesis.unpick?.sourceId && !links.some((st) => st.sourceId === s.id))
            .map((s) => (
              <option key={s.id} value={s.id}>
                [{keyOf(s)}] {s.title}
              </option>
            ))}
        </select>
        {!!sentence.extraction?.unmatched.length && (
          <p>
            {sentence.extraction.unmatched.length === 1
              ? 'This replaces the unresolved marker. Add the other references too if it is a group.'
              : 'Edit the block to remove any resolved markers.'}
          </p>
        )}
        <button className="tk-btn" disabled={!candidate} onClick={add}>
          Link to sentence
        </button>
      </details>
    </>
  )
}
