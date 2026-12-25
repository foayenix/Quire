import { setUI, type UIState } from '../store'

/**
 * Enter the Reader for a source. The canvas viewport is persisted on every
 * move (thesis.viewport), so returning restores the exact prior pan/zoom —
 * an explicit brief requirement.
 */
export function openReader(sourceId: string, highlightId?: string, judging?: UIState['judging']) {
  setUI((u) => ({
    readerOrigin: u.view === 'library' ? 'library' : undefined,
    view: 'reader',
    readerSourceId: sourceId,
    readerHighlightId: highlightId ?? null,
    judging,
    selection: null,
    panel: null,
    ...(judging && { overlay: null }),
  }))
}

export function closeReader() {
  setUI((u) => ({
    view: !u.returnToDesk && u.readerOrigin ? 'library' : 'canvas',
    readerOrigin: undefined,
    readerSourceId: null,
    readerHighlightId: null,
    overlay: u.returnToDesk ? 'desk' : u.judging?.from === 'voice' ? 'voice' : null,
    voiceFocus: u.judging?.from === 'voice' ? u.judging.item.key : u.voiceFocus,
    panel: u.judging?.from === 'review' ? 'review' : null,
    judging: undefined,
  }))
}
