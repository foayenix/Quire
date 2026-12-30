import type { Block, Sentence, Source, Stitch } from '../model/types'

export interface Row {
  block: Block
  sentence: Sentence
  links: Stitch[]
}
export function indexPaper(blocks: Block[], stitches: Stitch[], sources: Source[]) {
  const bySentence = new Map<string, Stitch[]>()
  for (const st of stitches) {
    const group = bySentence.get(st.sentenceId) ?? []
    group.push(st)
    bySentence.set(st.sentenceId, group)
  }
  const refs = new Map(sources.map((s) => [s.id, s]))
  const uses = new Map<string, Row[]>()
  const rows: Row[] = []
  const sections = new Map<string, Row[]>()
  for (const block of [...blocks].sort((a, b) => (a.spineIndex ?? Infinity) - (b.spineIndex ?? Infinity))) {
    if (block.reserved) continue
    for (const sentence of block.sentences) {
      const links = bySentence.get(sentence.id) ?? []
      if (!sentence.text.trim() && !links.length) continue
      const row = { sentence, block, links }
      rows.push(row)
      if (!sections.has(block.kicker)) sections.set(block.kicker, [])
      sections.get(block.kicker)!.push(row)
      for (const id of new Set(links.map((st) => st.sourceId))) {
        if (!uses.has(id)) uses.set(id, [])
        uses.get(id)!.push(row)
      }
    }
  }
  return { refs, uses, rows, sections }
}
export type PaperIndex = ReturnType<typeof indexPaper>
export function needsReview(row: Row) {
  return !!row.sentence.extraction?.unmatched.length || row.links.some((st) => !!st.reviewText)
}

export function roleOf(heading: string) {
  if (/conclu|summary|implication/i.test(heading)) return 'Takeaway'
  if (/discuss|limitation|interpret/i.test(heading)) return 'Interpretation'
  if (/results?|findings|evaluation/i.test(heading)) return 'Findings'
  if (/method|design|material|experiment|data collection/i.test(heading)) return 'Approach'
  if (/intro|background|related work|literature|motivation/i.test(heading)) return 'Context'
  if (/abstract|opening/i.test(heading)) return 'Overview'
  return 'Section'
}

export function keyOf(s: Source) {
  return s.reference?.key || s.citationKey
}
