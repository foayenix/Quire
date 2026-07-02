import type { AppState } from '../store'
import type { Block, Source, Stitch } from './types'

/** Blocks in Spine reading order (loose blocks excluded). */
export function spineBlocks(state: Pick<AppState, 'blocks'>): Block[] {
  return state.blocks
    .filter((b) => b.spineIndex !== null)
    .sort((a, b) => (a.spineIndex! - b.spineIndex!))
}

/**
 * Footnote numbering, derived from spine order:
 * stitches ordered by block spine position, then sentence position within
 * the block, then creation order. Stitches into loose blocks get no number.
 */
export function footnoteNumbers(
  state: Pick<AppState, 'blocks' | 'stitches'>,
): Map<string, number> {
  const ordered: Stitch[] = []
  for (const block of spineBlocks(state)) {
    const sentenceIndex = new Map(block.sentences.map((s, i) => [s.id, i]))
    const inBlock = state.stitches
      .filter((st) => st.blockId === block.id)
      .sort((a, b) => {
        const ai = sentenceIndex.get(a.sentenceId) ?? 0
        const bi = sentenceIndex.get(b.sentenceId) ?? 0
        return ai !== bi ? ai - bi : a.createdAt - b.createdAt
      })
    ordered.push(...inBlock)
  }
  return new Map(ordered.map((st, i) => [st.id, i + 1]))
}

/** Footnote numbers per sentence of a block (a sentence may carry several). */
export function sentenceFootnotes(
  state: Pick<AppState, 'blocks' | 'stitches'>,
  blockId: string,
): Map<string, number[]> {
  const numbers = footnoteNumbers(state)
  const map = new Map<string, number[]>()
  for (const st of state.stitches) {
    if (st.blockId !== blockId) continue
    const n = numbers.get(st.id)
    if (n === undefined) continue
    const list = map.get(st.sentenceId) ?? []
    list.push(n)
    list.sort((a, b) => a - b)
    map.set(st.sentenceId, list)
  }
  return map
}

export function blockWordCount(block: Block): number {
  if (block.wordCount !== undefined) return block.wordCount
  const text = block.sentences.map((s) => s.text).join('')
  return text.split(/\s+/).filter(Boolean).length
}

export function highlightCount(state: Pick<AppState, 'highlights'>, sourceId: string): number {
  return state.highlights.filter((h) => h.sourceId === sourceId).length
}

/** Number of this source's highlights that are stitched somewhere. */
export function citedHighlightCount(state: Pick<AppState, 'stitches'>, sourceId: string): number {
  const ids = new Set(
    state.stitches.filter((st) => st.sourceId === sourceId && st.highlightId).map((st) => st.highlightId),
  )
  return ids.size
}

export function sourceStitchCount(state: Pick<AppState, 'stitches'>, sourceId: string): number {
  return state.stitches.filter((st) => st.sourceId === sourceId).length
}

/** Sources cited at least once, in order of first footnote (for the bibliography). */
export function citedSources(state: Pick<AppState, 'blocks' | 'stitches' | 'sources'>): Source[] {
  const numbers = footnoteNumbers(state)
  const first = new Map<string, number>()
  for (const st of state.stitches) {
    const n = numbers.get(st.id)
    if (n === undefined) continue
    if (!first.has(st.sourceId) || first.get(st.sourceId)! > n) first.set(st.sourceId, n)
  }
  return state.sources
    .filter((s) => first.has(s.id))
    .sort((a, b) => first.get(a.id)! - first.get(b.id)!)
}

export function totalWords(state: Pick<AppState, 'blocks'>): number {
  return spineBlocks(state).reduce((sum, b) => sum + blockWordCount(b), 0)
}
