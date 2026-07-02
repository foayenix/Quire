import { getState, setUI } from '../store'
import type { XY } from '../model/types'

/** Begin paying out a thread from a source card or highlight chip. */
export function startDragCite(opts: {
  sourceId: string
  highlightId?: string
  originPoint: XY
  cursorPoint: XY
}) {
  setUI({
    dragCite: {
      sourceId: opts.sourceId,
      highlightId: opts.highlightId,
      originPoint: opts.originPoint,
      cursorPoint: opts.cursorPoint,
    },
    selection: null,
  })
}

export function cancelDragCite() {
  if (getState().ui.dragCite) setUI({ dragCite: null })
}

/**
 * Forgiving per-sentence hit test: an exact span hit wins; otherwise, inside
 * a block, the nearest sentence line box within a small vertical slack wins
 * (line-height leading between lines must not break the aim).
 */
export function hitTestSentence(
  clientX: number,
  clientY: number,
): { blockId: string; sentenceId: string } | null {
  // walk the whole stack — SVG thread paths may sit above the prose
  const stack = document.elementsFromPoint(clientX, clientY)
  let blockEl: HTMLElement | null = null
  for (const el of stack) {
    const direct = el.closest?.('[data-sentence-id]') as HTMLElement | null
    if (direct) return { blockId: direct.dataset.blockId!, sentenceId: direct.dataset.sentenceId! }
    if (!blockEl) blockEl = (el.closest?.('[data-block-id]') as HTMLElement | null) ?? null
  }
  if (!blockEl) return null
  const blockId = blockEl.dataset.blockId!

  let best: { sentenceId: string; dist: number } | null = null
  for (const span of blockEl.querySelectorAll<HTMLElement>('[data-sentence-id]')) {
    for (const r of span.getClientRects()) {
      if (clientX < r.left || clientX > r.right) continue
      const dy = clientY < r.top ? r.top - clientY : clientY > r.bottom ? clientY - r.bottom : 0
      if (dy <= 10 && (!best || dy < best.dist)) {
        best = { sentenceId: span.dataset.sentenceId!, dist: dy }
      }
    }
  }
  return best ? { blockId, sentenceId: best.sentenceId } : null
}
