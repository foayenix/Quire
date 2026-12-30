import type { PaperIndex, Row } from './explore'
import type { BoardLayout } from '../model/types'

export const sourceLimit = 4
const passageLimit = 3

// Use only actual, current sentence → source links. A bibliography entry by
// itself, an unresolved marker or a clipped passage never implies a new edge.
export function boardGraph(index: PaperIndex) {
  const entries = new Map<string, { row: Row; ids: string[]; pos: number }>()
  const uses = new Map<string, string[]>()
  let total = 0
  for (const row of index.rows) {
    const ids = [...new Set(row.links.map((l) => l.sourceId).filter((id) => index.refs.has(id)))]
    if (!ids.length) continue
    const key = row.sentence.id
    entries.set(key, { row, ids, pos: entries.size })
    for (const id of ids) {
      const list = uses.get(id) ?? []
      list.push(key)
      uses.set(id, list)
    }
    total += ids.length
  }
  const keys = [...entries.keys()]
  // Prefer a multi-source passage near the beginning whose references recur.
  // Skip table fragments if we have prose. Reading order breaks ties.
  let start = keys[0]
  let best = -Infinity
  for (const key of keys.slice(0, 32)) {
    const { row, ids } = entries.get(key)!
    const repeated = ids.slice(0, sourceLimit).filter((id) => uses.get(id)!.length > 1)
    const score =
      Math.min(ids.length, sourceLimit) +
      repeated.length * 2 -
      (ids.length > sourceLimit ? 2 : 0) -
      (row.sentence.text.length < 35 || row.sentence.text.length > 500 ? 4 : 0)
    if (score > best) {
      start = key
      best = score
    }
  }
  return { index, entries, uses, keys, start, total }
}
export type BoardGraph = ReturnType<typeof boardGraph>

export function ordered(keys: string[], order?: string[]) {
  if (!order?.length) return keys
  return [...new Set([...order.filter((k) => keys.includes(k)), ...keys])]
}

export function moveCard(keys: string[], from: number, to: number) {
  if (to === from || to < 0 || to >= keys.length || from < 0 || from >= keys.length) return keys
  const copy = [...keys]
  copy.splice(to, 0, ...copy.splice(from, 1))
  return copy
}

export function cluster(graph: BoardGraph, focus?: BoardLayout) {
  const { entries, uses, keys, start } = graph
  const anchor = focus && entries.has(focus.sentenceId) ? focus.sentenceId : start
  const centre = entries.get(anchor)
  if (!centre) return
  const { ids, pos } = centre
  const first = Math.floor(Math.max(0, ids.indexOf(focus?.sourceId ?? '')) / sourceLimit) * sourceLimit
  const sources = ids.slice(first, first + sourceLimit)
  const passages = [anchor]
  // Favour a second shared citation group and one specific use of a
  // reference. No traversal through hundreds of unrelated table rows.
  const overlap = new Map<string, number>()
  for (const id of sources)
    for (const key of uses.get(id)!) {
      if (key !== anchor) overlap.set(key, (overlap.get(key) ?? 0) + 1)
    }
  const score = (key: string) => {
    const e = entries.get(key)!
    return overlap.get(key)! * 5 - Math.log2(1 + Math.abs(e.pos - pos)) - Math.min(4, e.ids.length) * 0.35
  }
  const related = [...overlap.keys()].sort((a, b) => score(b) - score(a))
  for (const key of related.slice(0, passageLimit - 1)) passages.push(key)
  // Small or sparse papers may have no shared bibliography entries. Bring in
  // neighbouring passages with their own links rather than marooning a card.
  for (
    let distance = 1;
    ids.length <= sourceLimit && distance < passageLimit && passages.length < passageLimit;
    distance++
  ) {
    for (const n of [pos + distance, pos - distance]) {
      const key = keys[n]
      if (
        !key ||
        passages.includes(key) ||
        sources.length === sourceLimit ||
        passages.length === passageLimit
      )
        continue
      passages.push(key)
      const next = entries.get(key)!.ids[0]
      if (!sources.includes(next)) sources.push(next)
    }
  }
  if (ids.length <= sourceLimit) {
    for (const key of passages)
      for (const id of entries.get(key)!.ids) {
        if (sources.length < sourceLimit && !sources.includes(id)) sources.push(id)
      }
  }
  passages.sort((a, b) => entries.get(a)!.pos - entries.get(b)!.pos)
  const refs = ordered(sources, focus?.sources)
  const rows = ordered(passages, focus?.passages)
  const edges = rows.flatMap((to) => {
    const linked = entries.get(to)!.ids
    return refs.filter((from) => linked.includes(from)).map((from) => ({ from, to }))
  })
  const mostUsed = [...refs].sort(
    (a, b) => edges.filter((e) => e.from === b).length - edges.filter((e) => e.from === a).length,
  )[0]
  return { anchor, pos, first, refs, rows, edges, mostUsed }
}
export type Cluster = NonNullable<ReturnType<typeof cluster>>
