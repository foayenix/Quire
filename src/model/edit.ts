import { getState, newId, setState } from '../store'
import type { Sentence, Stitch } from './types'
import { sentenceAtOffset } from './sentences'

// Preserve identity around the changed range. Keep uncertain links for explicit review.
export function remap(old: Sentence[], text: string) {
  const before = old.map((s) => s.text).join('')
  if (before === text) return { sentences: old, targets: new Map<string, { id: string; review?: string }>() }
  const parts = [...new Intl.Segmenter('en', { granularity: 'sentence' }).segment(text)].map((x) => x.segment)
  if (!parts.length) parts.push('')
  let start = 0,
    end = 0
  while (start < before.length && before[start] === text[start]) start++
  while (end < Math.min(before.length, text.length) - start && before.at(-1 - end) === text.at(-1 - end))
    end++
  const sentences: Sentence[] = parts.map((text) => ({ text, id: '' }))
  const targets = new Map<string, { id: string; review?: string }>()
  let pos = 0
  for (const s of old) {
    const a = pos
    pos += s.text.length
    const offset = a < start ? a : a >= before.length - end ? a + text.length - before.length : start
    const point = offset + Math.min(s.text.length - 1, Math.max(0, s.text.search(/\S/)))
    let i = sentenceAtOffset(sentences, Math.max(0, point))
    const exact = parts.reduce<number[]>((r, t, j) => (t.trim() === s.text.trim() ? [...r, j] : r), [])
    if (exact.length === 1) i = exact[0]
    const t = sentences[i]
    if (!t.id) t.id = s.id
    const changed = s.text.trim() !== t.text.trim()
    if (!changed && s.extraction) t.extraction = s.extraction
    else if (changed && s.extraction?.unmatched.length && !t.extraction) {
      const unmatched = s.extraction.unmatched.filter((marker) => t.text.includes(marker))
      if (unmatched.length) t.extraction = { original: s.extraction.original, unmatched }
    }
    targets.set(s.id, { id: t.id, review: changed && s.text.trim() ? s.text : undefined })
  }
  for (const sent of sentences) if (!sent.id) sent.id = newId('sent')
  return { sentences, targets }
}
export function editBlock(
  id: string,
  text: string,
  kicker: string,
  cite?: { offset: number; sourceId: string; highlightId?: string },
) {
  const state = getState(),
    block = state.blocks.find((b) => b.id === id)
  if (!block) return
  const { sentences, targets } = remap(block.sentences, text)
  const stitches: Stitch[] = state.stitches.map((st) => {
    const to = st.blockId === id ? targets.get(st.sentenceId) : undefined
    if (!to) return st
    const previous = st.reviewText || to.review
    return {
      ...st,
      sentenceId: to.id,
      reviewText:
        previous?.trim() === sentences.find((s) => s.id === to.id)?.text.trim() ? undefined : previous,
    }
  })
  const target = cite ? sentences[sentenceAtOffset(sentences, cite.offset)].id : undefined
  if (
    cite &&
    target &&
    !stitches.some(
      (st) =>
        st.blockId === id &&
        st.sentenceId === target &&
        st.sourceId === cite.sourceId &&
        st.highlightId === cite.highlightId,
    )
  )
    stitches.push({
      id: newId('st'),
      createdAt: Date.now(),
      type: 'cites',
      blockId: id,
      sourceId: cite.sourceId,
      highlightId: cite.highlightId,
      sentenceId: target,
    })
  setState({
    thesis: { ...state.thesis, lastBlock: id },
    blocks: state.blocks.map((b) => (b === block ? { ...b, sentences, kicker, wordCount: undefined } : b)),
    stitches,
  })
}
