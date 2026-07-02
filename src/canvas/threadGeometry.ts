import type { XY } from '../model/types'

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

/** Point where a ray from the rect center toward `target` crosses the rect edge. */
export function rectEdgePoint(rect: Rect, target: XY): XY {
  const cx = rect.x + rect.w / 2
  const cy = rect.y + rect.h / 2
  const dx = target.x - cx
  const dy = target.y - cy
  if (dx === 0 && dy === 0) return { x: cx, y: cy }
  const sx = dx !== 0 ? rect.w / 2 / Math.abs(dx) : Infinity
  const sy = dy !== 0 ? rect.h / 2 / Math.abs(dy) : Infinity
  const s = Math.min(sx, sy)
  return { x: cx + dx * s, y: cy + dy * s }
}

export interface ThreadPath {
  d: string
  origin: XY
  anchor: XY
  midpoint: XY
}

/**
 * Thread curve — a slender cubic bezier with a gentle perpendicular bow,
 * like binding thread relaxed between two points.
 */
export function threadPath(origin: XY, anchor: XY, bow = 1): ThreadPath {
  const dx = anchor.x - origin.x
  const dy = anchor.y - origin.y
  const dist = Math.hypot(dx, dy) || 1
  const k = Math.min(30, dist * 0.1) * bow
  const px = (dy / dist) * k
  const py = (-dx / dist) * k
  const c1 = { x: origin.x + dx * 0.32 + px, y: origin.y + dy * 0.32 + py }
  const c2 = { x: origin.x + dx * 0.68 + px, y: origin.y + dy * 0.68 + py }
  const d = `M ${origin.x} ${origin.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${anchor.x} ${anchor.y}`
  const midpoint = cubicAt(origin, c1, c2, anchor, 0.5)
  return { d, origin, anchor, midpoint }
}

export function cubicAt(p0: XY, p1: XY, p2: XY, p3: XY, t: number): XY {
  const u = 1 - t
  return {
    x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
    y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
  }
}

const anchorCache = new Map<string, XY>()

/**
 * Flow-coordinate position of a sentence span's first line start, relative to
 * its block node origin. Measured from the DOM (spans carry data attributes),
 * divided by zoom to undo the viewport transform. Falls back to the last
 * measurement when the span isn't rendered (semantic-zoom map state).
 */
export function sentenceAnchorOffset(sentenceId: string, zoom: number): XY | null {
  const el = document.querySelector(`[data-sentence-id="${CSS.escape(sentenceId)}"]`)
  const nodeEl = el?.closest('.react-flow__node')
  if (!el || !nodeEl) return anchorCache.get(sentenceId) ?? null
  const rects = (el as HTMLElement).getClientRects()
  if (rects.length === 0) return anchorCache.get(sentenceId) ?? null
  const r = rects[0]
  const nr = nodeEl.getBoundingClientRect()
  const offset = { x: (r.left - nr.left) / zoom, y: (r.top + r.height / 2 - nr.top) / zoom }
  anchorCache.set(sentenceId, offset)
  return offset
}
