import { validCheck } from '../unpick/evidence'
import { useSyncExternalStore } from 'react'
import type {
  Block,
  Highlight,
  QuoteCard,
  Region,
  ReviewFinding,
  Source,
  Stitch,
  Thesis,
  ThreadType,
  Viewport,
} from '../model/types'

export type Overlay =
  'unpick' | 'vault' | 'desk' | 'search' | 'settings' | 'import' | 'export' | 'help' | null
export type Panel = 'spine' | 'review' | null
export type View = 'canvas' | 'reader' | 'library'

export interface Selection {
  kind: 'source' | 'block' | 'quote' | 'stitch'
  id: string
}

export interface DragCite {
  /** origin of the payed-out thread */
  sourceId: string
  highlightId?: string
  originPoint: { x: number; y: number } // flow coordinates
  cursorPoint: { x: number; y: number }
  /** target under cursor, when aiming at a sentence */
  target?: { blockId: string; sentenceId: string }
  /** set when dropped and awaiting type pick */
  picking?: boolean
  pickType?: ThreadType
}

export interface UIState {
  unpickFile?: { id: string; name: string }
  unpickTarget?: string
  returnToUnpick?: boolean
  returnToDesk?: { filter: string; tab: string; scroll: number }
  draftTarget?: string
  readerOrigin?: 'library'
  libraryQuery?: string
  startupError?: string
  saving?: boolean
  saveFailed?: boolean
  focusMode?: boolean
  view: View
  readerSourceId: string | null
  /** canvas viewport saved when leaving for Reader/Library — restored on return */
  savedViewport: Viewport | null
  activeTool: 'thread' | null
  selection: Selection | null
  panel: Panel
  overlay: Overlay
  dark: boolean
  zoom: number
  dragCite: DragCite | null
  editingBlockId: string | null
  /** node id to pan/zoom to when the canvas next shows ("Show on canvas", Review "show") */
  focusObjectId: string | null
  /** highlight selected in the Reader rail */
  readerHighlightId: string | null
  /** review findings (derived on demand, kept for dismissal state) */
  findings: ReviewFinding[]
  reviewBusy: boolean
  onboardingStep: number | null
  toast: string | null
  /** parsed-but-unconfirmed PDF import (file blob held in module memory) */
  importDraft: ImportDraft | null
}

export interface ImportDraft {
  fileName: string
  fileSize: number
  pageCount: number
  parseMs: number
  title: string
  authors: string
  year: string
  publisher: string
  citationKey: string
  /** the field Quire is least sure about (e.g. Year from file metadata) */
  flaggedField: 'year' | null
  flagNote: string | null
  dropPosition: { x: number; y: number } | null
  /** true while the PDF is being read */
  reading?: boolean
}

export interface AppState {
  thesis: Thesis
  /** Every thesis in the binding — metadata only; the active one's entities are loaded. */
  theses: Thesis[]
  sources: Source[]
  highlights: Highlight[]
  blocks: Block[]
  stitches: Stitch[]
  regions: Region[]
  quoteCards: QuoteCard[]
  ui: UIState
  hydrated: boolean
}

export const initialState: AppState = {
  thesis: {
    id: 'thesis-1',
    title: '',
    citationStyle: 'chicago',
    appearance: 'light',
    viewport: { x: 0, y: 0, zoom: 1 },
    lastSavedAt: null,
    onboarded: false,
  },
  theses: [],
  sources: [],
  highlights: [],
  blocks: [],
  stitches: [],
  regions: [],
  quoteCards: [],
  ui: {
    view: 'canvas',
    readerSourceId: null,
    savedViewport: null,
    activeTool: null,
    selection: null,
    panel: null,
    overlay: null,
    dark: false,
    zoom: 1,
    dragCite: null,
    editingBlockId: null,
    focusObjectId: null,
    readerHighlightId: null,
    findings: [],
    reviewBusy: false,
    onboardingStep: null,
    toast: null,
    importDraft: null,
  },
  hydrated: false,
}

let state: AppState = initialState
const listeners = new Set<() => void>()

export function getState(): AppState {
  return state
}

export function setState(patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)) {
  const p = typeof patch === 'function' ? patch(state) : patch
  const next = { ...state, ...p }
  // Never carry a human judgement across a changed claim, source or passage.
  if ((p.stitches || p.blocks || p.sources || p.highlights) && next.stitches.some((st) => st.check)) {
    const sameProject = state.thesis.id === next.thesis.id
    const oldSources = new Map(state.sources.map((s) => [s.id, s]))
    const sources = new Map(next.sources.map((s) => [s.id, s]))
    const sentences = new Map(next.blocks.flatMap((b) => b.sentences.map((s) => [s.id, s] as const)))
    const highlights = new Map(next.highlights.map((h) => [h.id, h]))
    next.stitches = next.stitches.map((st) => {
      if (!st.check) return st
      const prev = oldSources.get(st.sourceId),
        source = sources.get(st.sourceId)
      const replaced =
        sameProject &&
        prev &&
        source &&
        (source?.fileId !== prev.fileId ||
          source.title !== prev.title ||
          source.doi !== prev.doi ||
          source.authors !== prev.authors ||
          source.year !== prev.year)
      if (
        source &&
        !replaced &&
        validCheck(st, sentences.get(st.sentenceId), highlights.get(st.highlightId || ''))
      )
        return st
      return { ...st, check: undefined, type: st.type === st.check.verdict ? 'cites' : st.type }
    })
  }
  state = next
  listeners.forEach((l) => l())
}

export function setUI(patch: Partial<UIState> | ((u: UIState) => Partial<UIState>)) {
  const p = typeof patch === 'function' ? patch(state.ui) : patch
  setState({ ui: { ...state.ui, ...p } })
}

export function subscribe(l: () => void) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

/** Subscribe a component to the whole store; select with useMemo where needed. */
export function useApp(): AppState {
  return useSyncExternalStore(subscribe, getState)
}

// dev-only introspection for tests
if (typeof window !== 'undefined' && import.meta.env?.DEV) {
  ;(window as unknown as Record<string, unknown>).__quire = { getState, setUI }
}

let idCounter = 0
export function newId(prefix: string): string {
  idCounter += 1
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`
}
