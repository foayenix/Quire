import { useState } from 'react'
import { keyOf, roleOf, type PaperIndex, type Row } from './explore'

// The argument map is a reading aid. Roles are heading cues; shared references
// are graph edges, never a claim that one section logically entails another.
export function ArgumentMap({
  index,
  trace,
  reverse,
}: {
  index: PaperIndex
  trace: (r: Row) => void
  reverse: (id: string) => void
}) {
  const [active, select] = useState<string>()
  const all = [...index.sections]
  const current =
    active && index.sections.has(active)
      ? active
      : (all.find(([, rows]) => rows.some((r) => r.links.length))?.[0] ?? all[0]?.[0])
  const rows = index.sections.get(current) ?? []
  const ids = new Set(rows.flatMap((r) => r.links.map((s) => s.sourceId)))
  const linked = rows.filter((r) => r.links.length)
  return (
    <div className="up-map">
      <section>
        <div className="up-eyebrow">Argument map · Reading order</div>
        <p>
          Roles are suggested from headings. Select a section to see which sources it shares with the rest of
          the paper.
        </p>
        <div className="up-timeline">
          {all.map(([heading, group], i) => {
            const refs = new Set(group.flatMap((r) => r.links.map((s) => s.sourceId)))
            const shared = [...refs].filter((id) => ids.has(id))
            return (
              <button key={heading} aria-pressed={heading === current} onClick={() => select(heading)}>
                <span className="up-no">{String(i + 1).padStart(2, '0')}</span>
                <span>
                  <span className="up-eyebrow">
                    {roleOf(heading)} {group[0].block.page ? ' · p. ' + group[0].block.page : ''}
                  </span>
                  <strong>{heading || 'Untitled section'}</strong>
                </span>
                <span className="up-meta">
                  {refs.size} {refs.size === 1 ? 'source' : 'sources'}
                  {heading !== current && shared.length > 0 && <b> · {shared.length} shared</b>}
                </span>
              </button>
            )
          })}
        </div>
      </section>
      <aside key={current}>
        <div className="up-eyebrow">Section in focus</div>
        <h2>{current}</h2>
        <p>
          {rows.length} sentences · {linked.length} with links
        </p>
        {rows[0] && (
          <button className="tk-link" onClick={() => trace(rows[0])}>
            Read from here →
          </button>
        )}
        <h3>Sources across sections</h3>
        {[...ids].map((id) => {
          const src = index.refs.get(id)
          if (!src) return null
          const others = [...new Set(index.uses.get(id)?.map((r) => r.block.kicker))].filter(
            (t) => t !== current,
          )
          return (
            <button key={id} className="up-listing" onClick={() => reverse(id)}>
              <b>
                [{keyOf(src)}] {src.title}
              </b>
              <span>{others.length ? 'Also cited in ' + others.join(' · ') : 'Only cited here'}</span>
            </button>
          )
        })}
        {!ids.size && <p>No linked references found in this section.</p>}
        <h3>Passages</h3>
        {(linked.length ? linked : rows).map((r) => (
          <button className="up-listing" key={r.sentence.id} onClick={() => trace(r)}>
            {r.sentence.text}
            <span>Trace sentence →</span>
          </button>
        ))}
      </aside>
    </div>
  )
}
