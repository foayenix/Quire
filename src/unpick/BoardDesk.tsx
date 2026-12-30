import { useLayoutEffect, useRef, useState, type ReactNode, type PointerEvent as ReactPointer } from 'react'
import type { Source } from '../model/types'
import { needsReview } from './explore'
import { anchored } from './anchors'
import { moveCard, type BoardGraph, type Cluster } from './boardGraph'

type Lane = 'refs' | 'rows'
type Edge = Cluster['edges'][number]
type Coords = { x: number; y: number }
type Drag = { pointer: number; top: number; at: number; moving: boolean; y: number }
interface DeskProps {
  graph: BoardGraph
  cards: Cluster
  selected: string
  choose: (id: string) => void
  reorder: (side: Lane, order: string[], key: string) => void
  labels?: Map<string, ReactNode>
}

export function authorLabel(s: Source) {
  // Only abbreviate clear surname/initial pairs. The full entry stays below.
  const pairs = s.authors.split(/,\s*/u)
  if (pairs.length % 2 === 0 && pairs.every((v, i) => !(i % 2) || /^(?:\p{Lu}\.?\s*){1,4}$/u.test(v)))
    return pairs[0] + (pairs.length === 2 ? '' : pairs.length === 4 ? ' & ' + pairs[2] : ' et al.')
  return s.authors || 'Unknown author'
}

function Threads({
  desk,
  cards,
  selected,
}: {
  desk: HTMLDivElement | null
  cards: Cluster
  selected: string
}) {
  const [pins, setPins] = useState<{ edge: Edge; left: Coords; right: Coords }[]>([])
  useLayoutEffect(() => {
    if (!desk) return
    const elements = new Map(
      Array.from(desk.querySelectorAll<HTMLElement>('[data-slip]'), (el) => [el.dataset.slip!, el]),
    )
    function draw() {
      const container = desk!.getBoundingClientRect()
      const boxes = new Map([...elements].map(([id, el]) => [id, el.getBoundingClientRect()]))
      function pin(edge: Edge, source: boolean) {
        const id = source ? edge.from : edge.to
        const b = boxes.get(id)!
        // Edges in the opposite lane's display order occupy separate pins.
        const peers = cards.edges.filter((e) => (source ? e.from : e.to) === id)
        const gap = Math.min(16, b.height / (peers.length + 1))
        return {
          x: (source ? b.right + 1 : b.left - 1) - container.left,
          y: b.top - container.top + b.height / 2 + (peers.indexOf(edge) - (peers.length - 1) / 2) * gap,
        }
      }
      setPins(cards.edges.map((edge) => ({ edge, left: pin(edge, true), right: pin(edge, false) })))
    }
    draw()
    const observer = new ResizeObserver(draw)
    observer.observe(desk)
    for (const el of elements.values()) observer.observe(el)
    desk.addEventListener('slipmove', draw)
    return () => {
      observer.disconnect()
      desk.removeEventListener('slipmove', draw)
    }
  }, [desk, cards])
  const active = (e: Edge) => e.from === selected || e.to === selected
  return (
    <svg className="ub-lines" aria-hidden="true">
      {[...pins]
        .sort((a, b) => Number(active(a.edge)) - Number(active(b.edge)))
        .map(({ edge, left: a, right: b }) => {
          const mid = (a.x + b.x) / 2
          const d =
            'M ' + a.x + ' ' + a.y + ' C ' + mid + ' ' + a.y + ' ' + mid + ' ' + b.y + ' ' + b.x + ' ' + b.y
          const on = active(edge)
          return (
            <g key={edge.from + ':' + edge.to} className={on ? 'ub-lit' : ''}>
              {on && <path d={d} className="ub-halo" />}
              <path className={'ub-edge' + (on ? ' is-on' : '')} d={d} />
              <circle cx={a.x} cy={a.y} r={on ? 3.8 : 2.5} />
              <circle cx={b.x} cy={b.y} r={on ? 3.8 : 2.5} />
            </g>
          )
        })}
    </svg>
  )
}

function Slip({
  side,
  item,
  chosen,
  lit,
  keys,
  choose,
  reorder,
  children,
}: {
  side: Lane
  item: string
  chosen: boolean
  lit: boolean
  keys: string[]
  children: ReactNode
} & Pick<DeskProps, 'choose' | 'reorder'>) {
  const drag = useRef<Drag | undefined>(undefined)
  const suppress = useRef(false)
  const at = keys.indexOf(item)
  function move(el: HTMLButtonElement, to: number) {
    const next = moveCard(keys, at, to)
    if (next !== keys) {
      reorder(side, next, item)
      requestAnimationFrame(() => el.focus({ preventScroll: true }))
    }
  }
  function start(e: ReactPointer<HTMLButtonElement>) {
    suppress.current = false
    if (!e.isPrimary || e.button !== 0 || keys.length < 2) return
    if (e.pointerType === 'touch' && !(e.target as HTMLElement).closest('.ub-grip')) return
    const el = e.currentTarget
    drag.current = {
      pointer: e.pointerId,
      top: el.getBoundingClientRect().top,
      at: e.clientY,
      moving: false,
      y: 0,
    }
    el.setPointerCapture(e.pointerId)
  }
  function shift(e: ReactPointer<HTMLButtonElement>) {
    const d = drag.current
    if (!d || d.pointer !== e.pointerId) return
    if (!d.moving && Math.abs(e.clientY - d.at) < 5) return
    const el = e.currentTarget,
      lane = el.parentElement!.getBoundingClientRect()
    d.moving = true
    d.y = Math.max(lane.top - d.top, Math.min(e.clientY - d.at, lane.bottom - el.offsetHeight - d.top))
    el.classList.add('ub-moving')
    el.style.setProperty('--shift', d.y + 'px')
    el.dispatchEvent(new Event('slipmove', { bubbles: true }))
  }
  function end(e: ReactPointer<HTMLButtonElement>) {
    const d = drag.current
    if (!d || e.pointerId !== d.pointer) return
    drag.current = undefined
    if (!d.moving) return
    const el = e.currentTarget
    suppress.current = true
    el.classList.remove('ub-moving')
    el.style.removeProperty('--shift')
    el.dispatchEvent(new Event('slipmove', { bubbles: true }))
    if (e.type !== 'pointerup') return
    const y = d.top + d.y + el.offsetHeight / 2
    const all = Array.from(el.parentElement!.children)
    const distance = (child: Element) => {
      const b = child.getBoundingClientRect()
      return Math.abs(y - b.top - b.height / 2)
    }
    const nearest = all.reduce((a, b) => (distance(a) <= distance(b) ? a : b))
    move(el, all.indexOf(nearest))
  }
  return (
    <button
      type="button"
      data-slip={item}
      className="ub-slip"
      data-lit={lit}
      aria-pressed={chosen}
      aria-keyshortcuts="ArrowUp ArrowDown"
      onPointerDown={start}
      onPointerMove={shift}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onClick={(e) => {
        if (!suppress.current || !e.detail) choose(item)
        suppress.current = false
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault()
          move(e.currentTarget, at + (e.key === 'ArrowUp' ? -1 : 1))
        }
      }}
    >
      {children}
      {keys.length > 1 && (
        <span className="ub-grip" aria-hidden="true" title="Drag to move or use ↑ and ↓">
          <svg width="12" height="16" viewBox="0 0 12 16" fill="currentColor">
            {[3, 8, 13].flatMap((y) => [3, 8].map((x) => <circle key={x + '-' + y} cx={x} cy={y} r="1.3" />))}
          </svg>
        </span>
      )}
    </button>
  )
}

export function BoardDesk({ graph, cards, selected, choose, reorder, labels }: DeskProps) {
  const [desk, setDesk] = useState<HTMLDivElement | null>(null)
  const linked = cards.edges.filter((e) => e.from === selected || e.to === selected)
  const lit = new Set(linked.flatMap((e) => [e.from, e.to]))
  function slip(side: Lane, id: string, children: ReactNode) {
    return (
      <Slip
        key={id}
        item={id}
        side={side}
        keys={cards[side]}
        lit={lit.has(id)}
        chosen={id === selected}
        choose={choose}
        reorder={reorder}
      >
        {children}
      </Slip>
    )
  }
  return (
    <div className="ub-desk" ref={setDesk}>
      <Threads desk={desk} cards={cards} selected={selected} />
      <section className="ub-lane ub-refs" aria-label="Source papers">
        <div className="ub-caption">
          <svg viewBox="0 0 18 18" aria-hidden="true">
            <path d="M3 1.5h8l4 4v11H3zM11 1.5v4h4M6 9h6M6 12h5" />
          </svg>
          Source papers
        </div>
        <div className="ub-stack">
          {cards.refs.map((id) => {
            const src = graph.index.refs.get(id)!
            return slip(
              'refs',
              id,
              <>
                <span className="ub-meta">
                  <span>{authorLabel(src)}</span>
                  <span className="ub-page">{src.year}</span>
                </span>
                <span className="ub-subject">
                  <mark>{labels?.get(id) || src.title || src.reference?.raw || 'Untitled reference'}</mark>
                </span>
              </>,
            )
          })}
        </div>
      </section>
      <section className="ub-lane ub-text" aria-label="Paper passages">
        <div className="ub-caption">
          <svg viewBox="0 0 18 18" aria-hidden="true">
            <path d="M1.5 3.5Q6 2.5 9 5Q12 2.5 16.5 3.5v11Q12.5 13.5 9 16Q5.5 13.5 1.5 14.5ZM9 5v11" />
          </svg>
          Paper passages
        </div>
        <div className="ub-stack">
          {cards.rows.map((id) => {
            const { row, ids } = graph.entries.get(id)!
            const count = cards.edges.filter((e) => e.to === id).length
            const label = labels?.get(id)
            const parts = label ? undefined : anchored(row.sentence, row.links)
            const text =
              label ||
              (parts
                ? parts.map((part, i) => (
                    <span key={i}>
                      {part.text}
                      {part.marker && (
                        <span className="ub-callout" title={part.marker}>
                          {part.marker.length <= 14 ? part.marker : '[…]'}
                        </span>
                      )}
                    </span>
                  ))
                : row.sentence.text.trim() || 'Removed sentence')
            const heading = row.block.kicker.replace(/^\d+(\.\d+)*\.?\s+/, '')
            return slip(
              'rows',
              id,
              <>
                <span className="ub-meta">
                  <span>{heading || 'Passage'}</span>
                  <span className="ub-page">{row.block.page ? 'p. ' + row.block.page : 'Draft'}</span>
                </span>
                <span className="ub-copy">{label ? text : <mark>{text}</mark>}</span>
                <span className="ub-hint">
                  {ids.length} {ids.length === 1 ? 'source' : 'sources'}
                  {count < ids.length ? ' · ' + count + ' shown' : ''}
                  {needsReview(row) ? ' · Review' : ''}
                </span>
              </>,
            )
          })}
        </div>
      </section>
    </div>
  )
}
