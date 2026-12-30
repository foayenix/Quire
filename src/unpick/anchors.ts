import type { Sentence, Stitch } from '../model/types'

export interface CitationAnchor {
  start: number
  marker: string
  sourceIds: string[]
}

// Printed offsets belong only to the unchanged source sentence. Never use a
// stale position to place a citation after an edit or a manual reassignment.
export function anchored(sentence: Sentence, links: Stitch[]) {
  const extraction = sentence.extraction
  if (!extraction?.anchors?.length || !links.length || links.some((st) => !st.origin || st.reviewText)) return
  const ids = new Map(links.map((st) => [st.sourceId, st]))
  const seen = new Set<string>()
  if (ids.size !== links.length) return
  const parts: { text: string; marker: string; refs: Stitch[] }[] = []
  let cursor = 0
  for (const a of extraction.anchors) {
    if (
      a.start < cursor ||
      !a.marker ||
      !a.sourceIds.length ||
      !extraction.original.startsWith(a.marker, a.start)
    )
      return
    const refs: Stitch[] = []
    for (const id of a.sourceIds) {
      const ref = ids.get(id)
      if (!ref) return
      refs.push(ref)
      seen.add(id)
    }
    parts.push({ text: extraction.original.slice(cursor, a.start), marker: a.marker, refs })
    cursor = a.start + a.marker.length
  }
  if (seen.size !== links.length) return
  parts.push({ text: extraction.original.slice(cursor), marker: '', refs: [] })
  return parts
}

export function exportLines(sentence: Sentence, refs: Stitch[]) {
  const parts = anchored(sentence, refs)
  if (!parts) return [{ text: sentence.text, refs }]
  const runs: { text: string; refs: Stitch[] }[] = []
  for (const part of parts) {
    const prev = runs.at(-1)
    if (prev && part.refs.length && /^\s*[,;]?\s*$/.test(part.text)) {
      // Consecutive markers such as [1], [2] form a single CSL cluster.
      prev.refs.push(...part.refs.filter((st) => !prev.refs.includes(st)))
    } else if (part.refs.length) {
      runs.push({ text: part.text.trimEnd(), refs: [...part.refs] })
    } else if (prev && /^[.!?]?\s*$/.test(part.text)) {
      prev.text += part.text
    } else if (part.text) runs.push({ text: part.text, refs: [] })
  }
  return runs
}
