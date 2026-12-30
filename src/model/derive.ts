import type { AppState } from '../store'
import type { Block, Source, Stitch } from './types'

/** Blocks in Spine reading order (loose blocks excluded). */
export function spineBlocks(state: Pick<AppState, 'blocks'>): Block[] {
  return state.blocks.filter((b) => b.spineIndex !== null).sort((a, b) => a.spineIndex! - b.spineIndex!)
}

/**
 * Footnote numbering, derived from spine order:
 * stitches ordered by block spine position, then sentence position within
 * the block, then creation order. Stitches into loose blocks get no number.
 */
export function footnoteNumbers(state: Pick<AppState, 'blocks' | 'stitches'>): Map<string, number> {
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

// A reconstructed paper can have hundreds of writing cards. Compute the
// shared numbering once per immutable pair of arrays, not once per card.
const numberCache = new WeakMap<Block[], WeakMap<Stitch[], Map<string, number>>>()
function cachedNumbers(state: Pick<AppState, 'blocks' | 'stitches'>) {
  let cache = numberCache.get(state.blocks)
  if (!cache) numberCache.set(state.blocks, (cache = new WeakMap()))
  let numbers = cache.get(state.stitches)
  if (!numbers) cache.set(state.stitches, (numbers = footnoteNumbers(state)))
  return numbers
}

/** Footnote numbers per sentence of a block (a sentence may carry several). */
export function sentenceFootnotes(
  state: Pick<AppState, 'blocks' | 'stitches'>,
  blockId: string,
): Map<string, number[]> {
  const numbers = cachedNumbers(state)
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
  const numbers = cachedNumbers(state)
  const first = new Map<string, number>()
  for (const st of state.stitches) {
    const n = numbers.get(st.id)
    if (n === undefined) continue
    if (!first.has(st.sourceId) || first.get(st.sourceId)! > n) first.set(st.sourceId, n)
  }
  return state.sources.filter((s) => first.has(s.id)).sort((a, b) => first.get(a.id)! - first.get(b.id)!)
}

/** Count the actual manuscript text. Sample estimates and loose notes stay out. */
export function totalWords(state: Pick<AppState, 'blocks'>): number {
  return state.blocks
    .filter((b) => !b.reserved && b.spineIndex !== null)
    .reduce((sum, b) => sum + blockWordCount(b), 0)
}

export interface SpineRow {
  block: Block
  /** Reading-order number shown in the panel and on canvas badges; null for reserved slots. */
  number: number | null
  /** Chapter group label emitted above this row when the region changes. */
  groupLabel?: string
  loose: boolean
}

/**
 * Spine panel rows — loose blocks first (they travel with the manuscript but
 * stay behind at export), then spined blocks grouped by region. Reading-order
 * numbers run across the whole list, skipping reserved slots.
 */
export function spineRows(state: Pick<AppState, 'blocks' | 'regions'>): SpineRow[] {
  const rows: SpineRow[] = []
  let n = 0
  for (const b of state.blocks.filter((x) => x.spineIndex === null)) {
    rows.push({ block: b, number: null, loose: true })
  }
  let lastRegion: string | undefined | symbol = Symbol('none') as unknown as string
  for (const b of spineBlocks(state)) {
    let groupLabel: string | undefined
    if (b.region !== lastRegion) {
      groupLabel = state.regions.find((r) => r.id === b.region)?.label ?? b.region
      lastRegion = b.region
    }
    rows.push({ block: b, number: b.reserved ? null : ++n, groupLabel, loose: false })
  }
  return rows
}

/** Reading-order numbers per block id (canvas badges while the Spine is open). */
export function spineNumbers(state: Pick<AppState, 'blocks' | 'regions'>): Map<string, number> {
  const m = new Map<string, number>()
  for (const row of spineRows(state)) if (row.number !== null) m.set(row.block.id, row.number)
  return m
}
