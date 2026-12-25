/** Core Quire data model — per handoff README "State Management". */

export type ThreadType = 'cites' | 'supports' | 'contradicts'
export type CitationStyle = 'chicago' | 'apa' | 'mla'

export interface XY {
  x: number
  y: number
}

export interface Viewport {
  x: number
  y: number
  zoom: number
}

export interface Thesis {
  id: string
  title: string
  citationStyle: CitationStyle
  appearance: 'light' | 'dark'
  viewport: Viewport
  lastSavedAt: number | null
  onboarded: boolean
  nextStep?: string
  dismissedPrompts?: string[]
  lastBlock?: string
  createdAt?: number
  /** Canvas pane settings */
  canvasSnap?: boolean
  canvasGrid?: boolean
  /** Export defaults pane */
  exportFormat?: 'docx' | 'latex' | 'pdf'
}

export interface Source {
  doi?: string
  csl?: Record<string,unknown>
  id: string
  title: string
  authors: string
  year: string
  publisher?: string
  journal?: string
  citationKey: string
  fileName?: string
  /** id into the `files` IDB store when a real PDF is attached */
  fileId?: string
  pageCount?: number
  position: XY
  region?: string
  lastOpenedAt?: number
  lastPage?: number
  unread?: boolean
  /** The writer's sentence this was found for, when it came from a search for missing papers */
  foundFor?: string
}

export interface Highlight {
  rects?: number[][]
  id: string
  sourceId: string
  page: number
  section?: string
  text: string
  note?: string
}

export interface Sentence {
  id: string
  text: string
}

export interface Block {
  id: string
  /** Kicker label, e.g. "3.2 — Situated knowledge" */
  kicker: string
  passageId?: string
  /** The voice note this section's first words were spoken in */
  voiceNoteId?: string
  sentences: Sentence[]
  position: XY
  width: number
  /** Position on the Spine; null = "loose" */
  spineIndex: number | null
  region?: string
  /** Display word count override (sample blocks are excerpts of longer prose). */
  wordCount?: number
  /** A reserved slot on the Spine — a numbered place with nothing written yet. */
  reserved?: boolean
}

/** A loose highlight placed on the canvas as a small yellow quote card. */
export interface QuoteCard {
  id: string
  highlightId: string
  position: XY
}

/** A recorded thought. The recording and the words first heard in it are never rewritten; `text` is the writer's. */
export interface VoiceNote {
  id: string
  createdAt: number
  /** Length of the recording in seconds */
  seconds: number
  /** id into the `files` IDB store. Missing only when a recovery point outlives a deleted recording. */
  fileId?: string
  /** File name, when the recording was uploaded */
  name?: string
  text: string
  /** Untouched transcript, set once the recording has been transcribed */
  heard?: string
  /** What the thought is about: a passage, a page, or nothing in particular */
  sourceId?: string
  page?: number
  highlightId?: string
  /** Place on the canvas, when it has one */
  position?: XY
}

export interface Stitch {
  reviewText?: string
  id: string
  /** Origin: a whole source, or a specific highlight within it */
  sourceId: string
  highlightId?: string
  /** Target: a specific sentence in a writing block */
  blockId: string
  sentenceId: string
  type: ThreadType
  createdAt: number
}

export interface Region {
  id: string
  label: string
  position: XY
}

export interface ReviewFinding {
  id: string
  category: string
  objectId: string
  objectKind: 'block' | 'source' | 'stitch'
  title: string
  quote?: string
  observation: string
  pillLabel?: string
  context?: string
  dismissed: boolean
}
