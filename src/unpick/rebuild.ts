import type { Block, Source, Stitch, Sentence } from '../model/types'
import type { ParsedPaper, ParsedReference, ParsedSentence } from './parse'

const ignored = new Set(
  'and the for using use used from with this that also based their into data study paper were are these results different between have been than which other state states more about analysis'.split(
    ' ',
  ),
)
function words(s: string) {
  return new Set((s.toLowerCase().match(/[\p{L}]{3,}/gu) ?? []).filter((w) => !ignored.has(w)))
}

// A clause suggestion is deliberately weaker than the observed callout. Avoid
// assigning the first source to the first clause just because they occur in order.
export function suggestClause(text: string, title: string) {
  const parts = text
    .split(/\s+(?:and|but|while|whereas|however)\s+|[;:]\s+/i)
    .map((t) => t.trim())
    .filter(Boolean)
  if (parts.length < 2 || parts.length > 10) return
  const titles = words(title)
  const ranked = parts
    .map((part) => ({ part, count: [...words(part)].filter((w) => titles.has(w)).length }))
    .sort((a, b) => b.count - a.count)
  if (ranked[0].count >= 2 && !ranked[1].count) return ranked[0].part
}

export function extractSentence(s: ParsedSentence, refs: Map<string, ParsedReference>) {
  const unmatched: string[] = [],
    links = new Map<string, string>()
  let text = s.text
  const safe = new Set<number>()
  for (const c of s.citations) {
    if (
      c.start < 0 ||
      c.end <= c.start ||
      s.text.slice(c.start, c.end) !== c.marker ||
      c.unresolved ||
      !c.keys.length ||
      !c.keys.every((key) => refs.has(key))
    ) {
      unmatched.push(c.marker)
      continue
    }
    for (const key of c.keys) if (!links.has(key)) links.set(key, c.marker)
    safe.add(c.start)
  }
  // Keep partial groups intact for review instead of exporting both a partial
  // managed reference and the original numeric group.
  for (const c of [...s.citations].reverse()) {
    if (!safe.has(c.start)) continue
    const left = text.slice(0, c.start)
    const right = text.slice(c.end)
    text = (/^([\s.,;:!?)]|$)/.test(right) ? left.trimEnd() : left) + right
  }
  if (safe.size) text = text.replace(/\s*\(\s*(?:(?:e\.g\.|i\.e\.)\s*)?[,;\s]*\)/gi, '')
  if (!text.trim() || !/[\p{L}\p{N}]/u.test(text)) {
    text = s.text
    links.clear()
    return { text, links, unmatched: s.citations.map((c) => c.marker) }
  }
  return { text, links, unmatched }
}

export function rebuild(parsed: ParsedPaper, id: (prefix: string) => string, now: number) {
  const refs = new Map(parsed.references.map((r) => [r.key, r]))
  const sources: Source[] = parsed.references.map((r) => ({
    id: id('src'),
    title: r.title || r.raw,
    authors: r.authors || 'Unknown author',
    year: r.year || 'n.d.',
    doi: r.doi,
    citationKey: '@ref' + r.key,
    reference: { key: r.key, raw: r.raw },
    position: { x: 0, y: 0 },
  }))
  const byKey = new Map(sources.map((s) => [s.reference!.key, s]))
  const stitches: Stitch[] = []
  let y = 0
  const firstUse = new Map<string, number>()
  const blocks: Block[] = parsed.blocks.map((b, i) => {
    const blockId = id('blk'),
      position = { x: 355, y }
    const sentences = b.sentences.map((s): Sentence => {
      const sentenceId = id('sent')
      const { text, links, unmatched } = extractSentence(s, refs)
      for (const [key, marker] of links) {
        const source = byKey.get(key)!
        if (!firstUse.has(source.id)) firstUse.set(source.id, y)
        stitches.push({
          id: id('st'),
          blockId,
          sentenceId,
          sourceId: source.id,
          type: 'cites',
          createdAt: now,
          origin: { marker, inferred: suggestClause(text, source.title) },
        })
      }
      const anchors = s.citations
        .filter((c) => !c.unresolved && c.keys.length && c.keys.every((k) => links.has(k)))
        .map((c) => ({ start: c.start, marker: c.marker, sourceIds: c.keys.map((k) => byKey.get(k)!.id) }))
      return {
        id: sentenceId,
        text,
        extraction: s.citations.length ? { original: s.text, unmatched, anchors } : undefined,
      }
    })
    const length = sentences.reduce((n, s) => n + s.text.length, 0)
    y += 108 + Math.ceil((length + sentences.length * 6) / 48) * 25 + Math.floor(b.section.length / 42) * 18
    return { id: blockId, page: b.page, kicker: b.section, sentences, position, width: 420, spineIndex: i }
  })
  let top = 0
  for (const s of [...sources].sort(
    (a, b) => (firstUse.get(a.id) ?? Infinity) - (firstUse.get(b.id) ?? Infinity),
  )) {
    top = Math.max(top, firstUse.get(s.id) ?? top)
    s.position = { x: 0, y: top }
    top += 122 + Math.ceil((s.title.length + s.authors.length) / 19) * 21
  }
  return { sources, blocks, stitches }
}
