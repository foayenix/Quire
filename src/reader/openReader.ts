import { setUI } from '../store'

/**
 * Enter the Reader for a source. The canvas viewport is persisted on every
 * move (thesis.viewport), so returning restores the exact prior pan/zoom —
 * an explicit brief requirement.
 */
export function openReader(sourceId: string, highlightId?: string) {
  setUI((u) => ({
    readerOrigin: u.view === 'library' ? 'library' : undefined,
    view: 'reader',
    readerSourceId: sourceId,
    readerHighlightId: highlightId ?? null,
    selection: null,
    panel: null,
  }))
}

export function closeReader() {
  setUI((u) => ({
    view: !u.returnToDesk && u.readerOrigin ? 'library' : 'canvas',
    readerOrigin: undefined,
    readerSourceId: null,
    readerHighlightId: null,
    overlay: u.returnToUnpick ? 'unpick' : u.returnToDesk ? 'desk' : null,
    returnToUnpick:undefined,
  }))
}
