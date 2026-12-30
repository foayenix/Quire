import { useMemo, useState, useLayoutEffect, useRef, type ReactNode } from 'react'
import { StitchGlyph } from '../components/glyphs'
import type { BoardLayout } from '../model/types'
import { anchored } from './anchors'
import { boardGraph, cluster, sourceLimit } from './boardGraph'
import { BoardDesk, authorLabel } from './BoardDesk'
import { BoardOverview } from './BoardOverview'
import { needsReview, type PaperIndex, type Row } from './explore'
import './board.css'

type Props = {
  index: PaperIndex
  initial?: BoardLayout
  labels?: Map<string, ReactNode>
  trace?: (row: Row, id?: string) => void
  reverse?: (id: string) => void
  original?: (row: Row) => void
  persist?: (layout: BoardLayout) => void
  onContext?: (row: Row) => void
}

export function Board({ index, initial, labels, trace, reverse, original, persist, onContext }: Props) {
  const graph = useMemo(() => boardGraph(index), [index])
  const [focus, aim] = useState(initial)
  const [pick, setPick] = useState(initial?.sourceId)
  const [lastSource, setLastSource] = useState(initial?.sourceId)
  const [wide, overview] = useState(false)
  const [layout, remember] = useState(initial)
  const stage = useRef<HTMLDivElement>(null)
  const details = useRef<HTMLElement>(null)
  const cards = useMemo(
    () =>
      cluster(graph, {
        ...focus,
        sentenceId: focus?.sentenceId || graph.start,
        sources: layout?.sources,
        passages: layout?.passages,
      }),
    [graph, focus, layout],
  )
  const selected =
    cards && pick && (cards.refs.includes(pick) || cards.rows.includes(pick)) ? pick : cards?.mostUsed
  const source = selected && cards?.refs.includes(selected) ? index.refs.get(selected) : undefined
  const item = selected && !source ? graph.entries.get(selected) : undefined
  const current =
    item?.row ??
    (cards &&
      graph.entries.get(
        cards.edges.find((e) => e.from === selected && e.to === cards.anchor)?.to ??
          cards.edges.find((e) => e.from === selected)?.to ??
          cards.anchor,
      )?.row)
  const pages = source
    ? [
        ...new Set(
          index.uses
            .get(source.id)
            ?.map((r) => r.block.page)
            .filter((p): p is number => !!p),
        ),
      ].sort((a, b) => a - b)
    : []
  useLayoutEffect(() => {
    if (current) onContext?.(current)
  }, [current, onContext])
  useLayoutEffect(() => {
    if (details.current) details.current.scrollTop = 0
  }, [selected, focus])
  useLayoutEffect(() => {
    if (stage.current) stage.current.scrollTop = 0
  }, [focus, wide])

  if (!cards || !selected || !current) {
    const row = index.rows.find(needsReview) ?? index.rows[0]
    return (
      <div className="ub-blank">
        <StitchGlyph size={36} color="var(--accent)" />
        <h2>No linked passages yet</h2>
        <p>
          Check the original wording and link a reference in Trace. Your first connection will appear here.
        </p>
        {row && trace && (
          <button className="tk-btn primary" onClick={() => trace(row)}>
            Open Trace
          </button>
        )}
      </div>
    )
  }
  const { pos, anchor, edges, rows, refs, first } = cards
  const shown = edges.filter((e) => e.to === selected)
  const activeSource = shown.find((e) => e.from === lastSource)?.from ?? shown[0]?.from
  const passage = graph.entries.get(anchor)!
  const rowCount = graph.keys.length
  function open(row: Row, id?: string, selectPassage = false) {
    aim({ sentenceId: row.sentence.id, sourceId: id })
    setPick(selectPassage || !id ? row.sentence.id : id)
    setLastSource(id)
    overview(false)
  }
  function choose(id: string) {
    if (refs.includes(id)) setLastSource(id)
    else if (source) setLastSource(source.id)
    setPick(id)
  }
  function save(side: 'rows' | 'refs', order: string[], id: string) {
    const next = {
      sentenceId: anchor,
      sourceId: passage.ids[first],
      sources: side === 'refs' ? order : refs,
      passages: side === 'rows' ? order : rows,
    }
    remember(next)
    choose(id)
    persist?.(next)
  }
  const originalText =
    item && anchored(item.row.sentence, item.row.links) ? item.row.sentence.extraction?.original : undefined
  const sourceUses = source ? (index.uses.get(source.id) ?? []) : []
  return (
    <section className="ub-board" aria-label="Citation board">
      <div className="ub-tools">
        <div className="ub-toggle" role="group" aria-label="Board scale">
          <button aria-pressed={!wide} onClick={() => overview(false)}>
            Cards
          </button>
          <button aria-pressed={wide} onClick={() => overview(true)}>
            Whole paper
          </button>
        </div>
        <div className="ub-total">
          <StitchGlyph size={18} color="var(--accent)" />
          {!wide && edges.length < graph.total && edges.length + ' of '}
          {graph.total} {graph.total === 1 ? 'link' : 'links'}
          {labels && <span> in excerpt</span>}
        </div>
        {!wide && rowCount > 1 && (
          <div className="ub-step">
            <button
              aria-label="Previous linked passage"
              disabled={!pos}
              onClick={() => open(graph.entries.get(graph.keys[pos - 1])!.row)}
            >
              ←
            </button>
            <span>
              <span className="ub-wide-label">Passage </span>
              {pos + 1} / {rowCount}
            </span>
            <button
              aria-label="Next linked passage"
              disabled={pos === rowCount - 1}
              onClick={() => open(graph.entries.get(graph.keys[pos + 1])!.row)}
            >
              →
            </button>
          </div>
        )}
      </div>
      {wide ? (
        <BoardOverview index={index} selected={current.sentence.id} onOpen={open} />
      ) : (
        <>
          <div className="ub-stage" ref={stage}>
            <BoardDesk
              graph={graph}
              cards={cards}
              selected={selected}
              choose={choose}
              reorder={save}
              labels={labels}
            />
          </div>
          <aside className="ub-details" aria-label="Selected card" ref={details}>
            <div className="ub-inspect" key={selected}>
              <div className="ub-info" aria-live="polite">
                {source ? (
                  <>
                    <div className="ub-label">
                      <span>
                        {authorLabel(source)} · {source.year}
                      </span>
                      <span>
                        {sourceUses.length} {sourceUses.length === 1 ? 'passage' : 'passages'}
                        {pages.length > 0 && ' · ' + (pages.length === 1 ? 'p. ' : 'pp. ') + pages.join(', ')}
                      </span>
                    </div>
                    <div className="ub-full">{source.title}</div>
                    <div className="ub-note">
                      {source.authors}
                      {source.doi && ' · ' + source.doi}
                    </div>
                    {source.reference && (
                      <details>
                        <summary>Bibliography entry</summary>
                        <div className="ub-note">{source.reference.raw}</div>
                      </details>
                    )}
                  </>
                ) : (
                  item && (
                    <>
                      <div className="ub-label">
                        <span>
                          {current.block.kicker || 'Passage'}{' '}
                          {current.block.page ? ' · p. ' + current.block.page : ''}
                        </span>
                        <span>
                          {item.ids.length} {item.ids.length === 1 ? 'source' : 'sources'}
                          {shown.length < item.ids.length ? ' · ' + shown.length + ' shown' : ''}
                          {needsReview(current) && ' · Review'}
                        </span>
                      </div>
                      <div className="ub-full">
                        {originalText || current.sentence.text || 'Removed sentence'}
                      </div>
                      {!originalText && (
                        <div className="ub-note">
                          {item.ids.map((id) => authorLabel(index.refs.get(id)!)).join(' · ')}
                        </div>
                      )}
                    </>
                  )
                )}
              </div>
              <div className="ub-actions">
                {item && item.ids.length > shown.length && (
                  <button
                    className="tk-link"
                    onClick={() => {
                      const offset =
                        current.sentence.id === anchor && first + sourceLimit < item.ids.length
                          ? first + sourceLimit
                          : 0
                      open(current, item.ids[offset], true)
                    }}
                  >
                    {current.sentence.id === anchor && first + sourceLimit >= item.ids.length
                      ? 'First sources'
                      : current.sentence.id === anchor
                        ? 'Next sources'
                        : 'Focus on this passage'}{' '}
                    →
                  </button>
                )}
                {source && reverse && (
                  <button className="tk-btn" onClick={() => reverse(source.id)}>
                    Reverse trace
                  </button>
                )}
                {item && trace && (
                  <button className="tk-btn" onClick={() => trace(current, activeSource)}>
                    Trace sentence
                  </button>
                )}
                {item && original && (
                  <button className="tk-link" onClick={() => original(current)}>
                    Open PDF{current.block.page ? ' p. ' + current.block.page : ''} ↗
                  </button>
                )}
                {source && sourceUses.length > 1 && (
                  <button
                    className="tk-link"
                    onClick={() => {
                      const i = sourceUses.indexOf(current)
                      open(sourceUses[(i + 1) % sourceUses.length], source.id, true)
                    }}
                  >
                    Next use →
                  </button>
                )}
              </div>
            </div>
          </aside>
        </>
      )}
    </section>
  )
}
