import { newId } from '../store'
import type { Sentence } from './types'

/** Split prose into sentence segments, keeping delimiters and trailing space. */
export function splitSentences(text: string): string[] {
  const parts: string[] = text.match(/[^.!?…]+[.!?…]+["”’)]?\s*/g) ?? []
  const consumed = parts.join('').length
  if (consumed < text.length) parts.push(text.slice(consumed))
  return parts.filter((p) => p.length > 0)
}

/**
 * Rebuild a block's sentences from edited text, preserving ids for sentences
 * whose text survived (so their stitches keep their anchors).
 */
export function rebuildSentences(old: Sentence[], text: string): Sentence[] {
  const oldByText = new Map(old.map((s) => [s.text, s]))
  return splitSentences(text).map((t) => {
    const kept = oldByText.get(t)
    if (kept) {
      oldByText.delete(t)
      return kept
    }
    return { id: newId('sent'), text: t }
  })
}

/** Index of the sentence containing a character offset. */
export function sentenceAtOffset(sentences: Sentence[], offset: number): number {
  let acc = 0
  for (let i = 0; i < sentences.length; i++) {
    acc += sentences[i].text.length
    if (offset < acc) return i
  }
  return Math.max(0, sentences.length - 1)
}
