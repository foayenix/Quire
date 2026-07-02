import { setUI } from '../store'

/**
 * Enter the Reader for a source. The Reader surface lands in Stage 6; until
 * then this only records which source was requested. Stage 6 also saves the
 * canvas viewport so the return trip restores exact pan/zoom.
 */
export function openReader(sourceId: string, highlightId?: string) {
  void highlightId
  setUI({ readerSourceId: sourceId })
}
