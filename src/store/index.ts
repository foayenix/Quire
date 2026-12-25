import type { FoundPaper } from '../papers/openalex'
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
  VoiceNote,
} from '../model/types'

export type Overlay = 'vault' | 'desk' | 'voice' | 'search' | 'settings' | 'import' | 'export' | 'help' | null
export type Panel = 'spine' | 'review' | null
export type View = 'canvas' | 'reader' | 'library'

export interface Selection {
  kind: 'source' | 'block' | 'quote' | 'voice' | 'stitch'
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

/** What a recording is about, fixed when it starts */
export interface VoiceTarget {
  sourceId?: string
  page?: number
  highlightId?: string
}
export interface VoiceJob {
  phase: 'waiting' | 'downloading' | 'transcribing' | 'failed'
  progress?: number
  error?: string
}

/** A passage in the writer's own library that may bear on a sentence or voice note. */
export interface LinkSuggestion {
  id: string
  /** The sentence or voice note it was found for */
  key: string
  sourceId: string
  page: number
  text: string
  /** Set when the passage is already one of the writer's highlights */
  highlightId?: string
}
export interface LinksState {
  busy?: { keys: string[]; label: string; percent?: number }
  error?: string
  /** What was found, with the words it was found for */
  found: Record<string, { text: string; items: LinkSuggestion[] }>
  /** Sources with no readable text to search */
  unread?: string[]
}

export interface PapersState {
  busy?: { key: string; label: string }
  problem?: { key: string; message: string; wantsKey: boolean }
  /** What was found for each sentence, with the sentence as it was and the words that were sent */
  found: Record<string, { text: string; words: string; items: FoundPaper[]; owned: string[] }>
}

export interface UIState {
  links: LinksState
  papers: PapersState
  /** The suggestion being read in its paper, and where to go back to */
  judging?: { item: LinkSuggestion; from: 'review' | 'desk' | 'voice' }
  recording: { phase: 'asking' | 'recording' | 'saving'; startedAt: number; target: VoiceTarget } | null
  voiceJobs: Record<string, VoiceJob>
  /** note to show when Voice notes opens */
  voiceFocus?: string
  returnToDesk?:{filter:string;tab:string;scroll:number}
  draftTarget?:string
  readerOrigin?:'library'
  libraryQuery?:string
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
  voiceNotes: VoiceNote[]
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
  voiceNotes: [],
  ui: {
    recording: null,
    voiceJobs: {},
    links: { found: {} },
    papers: { found: {} },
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
  state = { ...state, ...p }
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
