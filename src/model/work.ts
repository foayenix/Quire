import { getState, setState, setUI, newId, type AppState } from '../store'
import { rebuildSentences } from './sentences'
import type { Block, XY } from './types'

// Use canvas coordinates even if a new card is created away from the canvas.
export function freeSpot(s: AppState, preferred: XY, width: number, height: number) {
  const zoom = s.thesis.viewport.zoom
  const occupied = [
    ...s.sources.map((x) => ({ ...x.position, w: 200, h: 110 + 20 * Math.floor(x.title.length / 24) })),
    ...s.quoteCards.map((x) => ({ ...x.position, w: 230, h: 135 })),
    ...s.voiceNotes.flatMap((x) => (x.position ? [{ ...x.position, w: 230, h: 150 }] : [])),
    ...s.blocks
      .filter((b) => !b.reserved)
      .map((b) => ({
        ...b.position,
        w: b.width,
        h:
          100 +
          25 * Math.ceil(b.sentences.reduce((v, t) => v + t.text.length, 0) / Math.max(20, (b.width - 36) / 7)),
      })),
  ]
  for (const el of document.querySelectorAll<HTMLElement>('.react-flow__node')) {
    const id = el.dataset.id
    const obj =
      s.sources.find((x) => x.id === id) ??
      s.blocks.find((x) => x.id === id) ??
      s.quoteCards.find((x) => x.id === id) ??
      s.voiceNotes.find((x) => x.id === id)
    if (!obj?.position) continue
    const rect = el.getBoundingClientRect()
    if (rect.width) occupied.push({ ...obj.position, w: rect.width / zoom, h: rect.height / zoom })
  }
  const fits = (x: number, y: number) =>
    !occupied.some(
      (o) => x < o.x + o.w + 26 && x + width + 26 > o.x && y < o.y + o.h + 22 && y + height + 22 > o.y,
    )
  if (fits(preferred.x, preferred.y)) return preferred
  const v = s.thesis.viewport
  const xs = [preferred.x],
    ys = [preferred.y]
  for (const item of occupied) {
    xs.push(item.x + item.w + 30, item.x - width - 30)
    ys.push(item.y + item.h + 26, item.y - height - 26)
  }
  const near = (arr: number[], target: number, lo: number, hi: number) =>
    [...new Set(arr)]
      .filter((x) => x >= lo && x <= hi)
      .sort((a, b) => Math.abs(a - target) - Math.abs(b - target))
      .slice(0, 24)
  for (const x of near(xs, preferred.x, (10 - v.x) / zoom, (innerWidth - 10 - v.x) / zoom - width)) {
    for (const y of near(ys, preferred.y, (100 - v.y) / zoom, (innerHeight - 100 - v.y) / zoom - height)) {
      if (fits(x, y)) return { x, y }
    }
  }
  let y = preferred.y
  while (!fits(preferred.x, y)) y += height + 30
  return { x: preferred.x, y }
}

export function openDraft(id: string) {
  setUI({
    view: 'canvas',
    panel: null,
    overlay: 'desk',
    readerSourceId: null,
    readerHighlightId: null,
    returnToDesk: undefined,
    draftTarget: id,
    activeTool: null,
    editingBlockId: null,
  })
}

/** Open a new section, beside a passage and optionally opening with words the writer spoke. */
export function addSection(passageId?: string, spoken?: { id: string; text: string }) {
  const s = getState()
  const pending = passageId && !spoken && s.blocks.find((b) => b.passageId === passageId)
  if (pending) {
    openDraft(pending.id)
    return
  }
  const v = s.thesis.viewport
  const b: Block = {
    id: newId('blk'),
    kicker: 'Section ' + (1 + s.blocks.filter((b) => !b.reserved).length),
    width: 320,
    position: freeSpot(
      s,
      { x: (innerWidth * 0.63 - v.x) / v.zoom - 160, y: (innerHeight * 0.35 - v.y) / v.zoom },
      320,
      190,
    ),
    sentences: spoken?.text.trim()
      ? rebuildSentences([], spoken.text.trim())
      : [{ id: newId('sent'), text: '' }],
    voiceNoteId: spoken?.id,
    spineIndex: 1 + Math.max(-1, ...s.blocks.map((b) => b.spineIndex ?? -1)),
    passageId,
  }
  setState({ blocks: [...s.blocks, b], thesis: { ...s.thesis, lastBlock: b.id } })
  openDraft(b.id)
}

export function showPlan() {
  setUI({
    view: 'canvas',
    panel: null,
    overlay: 'desk',
    activeTool: null,
    returnToDesk: { tab: 'Plan', filter: '', scroll: 0 },
  })
}

export function lastPaper(s: AppState) {
  return s.sources.filter((p) => p.lastOpenedAt).sort((a, b) => (b.lastOpenedAt || 0) - (a.lastOpenedAt || 0))[0]
}
