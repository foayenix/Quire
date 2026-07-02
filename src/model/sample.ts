import type { AppState } from '../store'
import { initialState } from '../store'
import type { Block, Highlight, QuoteCard, Region, Source, Stitch } from './types'

/**
 * Sample thesis — "Situated Instruments", the second-year STS thesis drawn in
 * frame #2a. Seeded by onboarding's "Try a sample thesis".
 */

const sources: Source[] = [
  // Chapter 2 · Instruments
  { id: 'src-latour', title: 'Laboratory Life', authors: 'Latour & Woolgar', year: '1986', publisher: 'Princeton University Press', citationKey: '@latour1986', position: { x: 60, y: 170 }, region: 'ch2', pageCount: 296 },
  { id: 'src-hacking', title: 'Representing and Intervening', authors: 'Hacking', year: '1983', publisher: 'Cambridge University Press', citationKey: '@hacking1983', position: { x: 80, y: 300 }, region: 'ch2', pageCount: 287 },
  { id: 'src-shapin', title: 'Leviathan and the Air-Pump', authors: 'Shapin & Schaffer', year: '1985', publisher: 'Princeton University Press', citationKey: '@shapin1985', position: { x: 60, y: 430 }, region: 'ch2', pageCount: 440 },
  { id: 'src-collins', title: 'Changing Order', authors: 'Collins', year: '1985', publisher: 'SAGE Publications', citationKey: '@collins1985', position: { x: 90, y: 560 }, region: 'ch2', pageCount: 187 },
  // Chapter 3 · Situated knowledge
  { id: 'src-haraway', title: 'Situated Knowledges', authors: 'Haraway', year: '1988', journal: 'Feminist Studies', publisher: 'Feminist Studies', citationKey: '@haraway1988', position: { x: 730, y: 150 }, region: 'ch3', pageCount: 25 },
  { id: 'src-barad', title: 'Meeting the Universe Halfway', authors: 'Barad', year: '2007', publisher: 'Duke University Press', citationKey: '@barad2007', position: { x: 745, y: 285 }, region: 'ch3', pageCount: 524 },
  { id: 'src-daston', title: 'Objectivity', authors: 'Daston & Galison', year: '2007', publisher: 'Zone Books', citationKey: '@daston2007', position: { x: 730, y: 420 }, region: 'ch3', pageCount: 501 },
  { id: 'src-mol', title: 'The Body Multiple', authors: 'Mol', year: '2002', publisher: 'Duke University Press', citationKey: '@mol2002', position: { x: 760, y: 555 }, region: 'ch3', pageCount: 196 },
  // Methodology
  { id: 'src-suchman', title: 'Plans and Situated Actions', authors: 'Suchman', year: '2007', publisher: 'Cambridge University Press', citationKey: '@suchman2007', position: { x: 150, y: 750 }, region: 'meth', pageCount: 328 },
  { id: 'src-knorr', title: 'Epistemic Cultures', authors: 'Knorr Cetina', year: '1999', publisher: 'Harvard University Press', citationKey: '@knorrcetina1999', position: { x: 180, y: 880 }, region: 'meth', pageCount: 329 },
  // Unsorted
  { id: 'src-bowker', title: 'Sorting Things Out', authors: 'Bowker & Star', year: '1999', publisher: 'MIT Press', citationKey: '@bowker1999', position: { x: 1330, y: 210 }, unread: true, pageCount: 377 },
  { id: 'src-pickering', title: 'The Mangle of Practice', authors: 'Pickering', year: '1995', publisher: 'University of Chicago Press', citationKey: '@pickering1995', position: { x: 1335, y: 345 }, unread: true, pageCount: 296 },
]

const blocks: Block[] = [
  {
    id: 'blk-21',
    kicker: '2.1 — The instrument as inscription device',
    position: { x: 330, y: 160 },
    width: 320,
    spineIndex: 0,
    region: 'ch2',
    wordCount: 214,
    sentences: [
      { id: 'blk-21-s1', text: 'An instrument is never a passive window onto nature. ' },
      { id: 'blk-21-s2', text: 'Inscription devices convert material traces into the literary form of the fact' },
      { id: 'blk-21-s3', text: ', and the laboratory’s authority travels with the paper record. ' },
      { id: 'blk-21-s4', text: 'Even observation arrives already disciplined by apparatus' },
      { id: 'blk-21-s5', text: '.' },
    ],
  },
  {
    id: 'blk-22',
    kicker: '2.2',
    position: { x: 0, y: 0 },
    width: 0,
    spineIndex: 1,
    region: 'ch2',
    reserved: true,
    sentences: [],
  },
  {
    id: 'blk-23',
    kicker: '2.3 — Calibration as trust',
    position: { x: 350, y: 430 },
    width: 300,
    spineIndex: 2,
    region: 'ch2',
    wordCount: 156,
    sentences: [
      { id: 'blk-23-s1', text: 'Calibration outsources doubt. ' },
      { id: 'blk-23-s2', text: 'The regress of testing ends not in proof but in accepted practice' },
      { id: 'blk-23-s3', text: ' — a point the replication literature resists more than it refutes.' },
    ],
  },
  {
    id: 'blk-32',
    kicker: '3.2 — Situated knowledge',
    position: { x: 1000, y: 140 },
    width: 330,
    spineIndex: 3,
    region: 'ch3',
    wordCount: 182,
    sentences: [
      { id: 'blk-32-s1', text: 'The laboratory does not reveal facts so much as manufacture inscriptions. ' },
      { id: 'blk-32-s2', text: 'Objectivity is a practice of located seeing' },
      { id: 'blk-32-s3', text: ', not a view from nowhere, and ' },
      { id: 'blk-32-s4', text: 'apparatus and object are co-constituted in the cut' },
      { id: 'blk-32-s5', text: '. Any account of method must begin there.' },
    ],
  },
  {
    id: 'blk-34',
    kicker: '3.4 — The view from nowhere',
    position: { x: 1010, y: 430 },
    width: 310,
    spineIndex: 4,
    region: 'ch3',
    wordCount: 143,
    sentences: [
      { id: 'blk-34-s1', text: 'Aperspectival objectivity has its own history. ' },
      { id: 'blk-34-s2', text: 'Mechanical objectivity emerges as a moral economy of self-restraint' },
      { id: 'blk-34-s3', text: ', and ' },
      { id: 'blk-34-s4', text: 'the god trick is refused, not corrected' },
      { id: 'blk-34-s5', text: ' — though ' },
      { id: 'blk-34-s6', text: 'the clinic complicates the story' },
      { id: 'blk-34-s7', text: '.' },
    ],
  },
  {
    id: 'blk-meth',
    kicker: 'Methodology — field sites',
    position: { x: 430, y: 730 },
    width: 340,
    spineIndex: 5,
    region: 'meth',
    wordCount: 121,
    sentences: [
      { id: 'blk-meth-s1', text: 'Three sites anchor the study: a metrology lab, a university makerspace, and a citizen-science network. ' },
      { id: 'blk-meth-s2', text: 'Plans are resources for situated action, not scripts' },
      { id: 'blk-meth-s3', text: '; ' },
      { id: 'blk-meth-s4', text: 'each site sustains its own epistemic culture' },
      { id: 'blk-meth-s5', text: '.' },
    ],
  },
  {
    id: 'blk-intro',
    kicker: 'Intro — first pass',
    position: { x: 1280, y: 590 },
    width: 280,
    spineIndex: null,
    wordCount: 64,
    sentences: [
      { id: 'blk-intro-s1', text: 'What does a measurement owe to the room it was made in? ' },
      { id: 'blk-intro-s2', text: 'Start with the anecdote about the balance and the draught…' },
    ],
  },
]

const regions: Region[] = [
  { id: 'ch2', label: 'Chapter 2 · Instruments', position: { x: 60, y: 120 } },
  { id: 'ch3', label: 'Chapter 3 · Situated knowledge', position: { x: 730, y: 100 } },
  { id: 'meth', label: 'Methodology', position: { x: 430, y: 692 } },
  { id: 'unsorted', label: 'Unsorted', position: { x: 1356, y: 180 } },
]

/**
 * Haraway highlights — the first four match the Reader mock #3a exactly
 * (texts appear verbatim in the sample page prose so they auto-anchor).
 */
const harawayHighlights: Array<Partial<Highlight> & { text: string }> = [
  { text: 'the god trick of seeing everything from nowhere', page: 581, section: 'The god trick' },
  { text: 'objectivity is about particular and specific embodiment', page: 582, section: 'The persistence of vision' },
  {
    text: 'only partial perspective can be held accountable',
    page: 583,
    section: 'Partial perspective',
    note: 'Connect this to the calibration argument in 2.3? Same structure — trust ends in practice, not proof.',
  },
  { text: 'an account of vision is an account of responsibility', page: 585, section: 'Partial perspective' },
  { text: 'Feminist objectivity means quite simply situated knowledges', page: 581, section: 'The god trick' },
  { text: 'Vision is always a question of the power to see', page: 585, section: 'The god trick' },
  { text: 'the fantasy of a view that belongs to no body', page: 581, section: 'The god trick' },
  { text: 'We need the power of modern critical theories of how meanings and bodies get made', page: 580, section: 'The persistence of vision' },
  { text: 'infinite vision is an illusion, a god trick', page: 582, section: 'The persistence of vision' },
  { text: 'Situated knowledges are about communities, not about isolated individuals', page: 590, section: 'Objects as actors' },
  { text: 'the object of knowledge must be pictured as an actor and agent', page: 592, section: 'Objects as actors' },
  { text: 'Rational knowledge does not pretend to disengagement', page: 590, section: 'Objects as actors' },
  { text: 'Optics is a politics of positioning', page: 586, section: 'Objects as actors' },
  { text: 'Location is about vulnerability; location resists the politics of closure', page: 590, section: 'Objects as actors' },
  { text: 'a no-nonsense commitment to faithful accounts of a real world', page: 579, section: 'Introduction' },
]

function makeHighlights(): Highlight[] {
  const counts: Record<string, number> = {
    'src-latour': 12,
    'src-hacking': 7,
    'src-shapin': 9,
    'src-collins': 4,
    'src-barad': 6,
    'src-daston': 11,
    'src-mol': 3,
    'src-suchman': 8,
    'src-knorr': 5,
    'src-bowker': 2,
    'src-pickering': 1,
  }
  const out: Highlight[] = []
  harawayHighlights.forEach((h, i) => {
    out.push({
      id: `hl-haraway-${i + 1}`,
      sourceId: 'src-haraway',
      page: h.page ?? 580,
      section: h.section,
      text: h.text,
    })
  })
  for (const [sourceId, n] of Object.entries(counts)) {
    const src = sources.find((s) => s.id === sourceId)!
    for (let i = 1; i <= n; i++) {
      out.push({
        id: `hl-${sourceId.slice(4)}-${i}`,
        sourceId,
        page: 20 + i * 17,
        text: `A passage marked while reading ${src.title} — p. ${20 + i * 17}.`,
      })
    }
  }
  return out
}

const stitches: Stitch[] = [
  { id: 'st-1', sourceId: 'src-latour', blockId: 'blk-21', sentenceId: 'blk-21-s2', type: 'cites', createdAt: 1 },
  { id: 'st-2', sourceId: 'src-hacking', blockId: 'blk-21', sentenceId: 'blk-21-s4', type: 'supports', createdAt: 2 },
  { id: 'st-3', sourceId: 'src-collins', blockId: 'blk-23', sentenceId: 'blk-23-s2', type: 'cites', createdAt: 3 },
  { id: 'st-4', sourceId: 'src-haraway', highlightId: 'hl-haraway-2', blockId: 'blk-32', sentenceId: 'blk-32-s2', type: 'cites', createdAt: 4 },
  { id: 'st-5', sourceId: 'src-barad', blockId: 'blk-32', sentenceId: 'blk-32-s4', type: 'supports', createdAt: 5 },
  { id: 'st-6', sourceId: 'src-daston', blockId: 'blk-34', sentenceId: 'blk-34-s2', type: 'cites', createdAt: 6 },
  { id: 'st-7', sourceId: 'src-haraway', highlightId: 'hl-haraway-1', blockId: 'blk-34', sentenceId: 'blk-34-s4', type: 'cites', createdAt: 7 },
  { id: 'st-8', sourceId: 'src-mol', blockId: 'blk-34', sentenceId: 'blk-34-s6', type: 'contradicts', createdAt: 8 },
  { id: 'st-9', sourceId: 'src-suchman', blockId: 'blk-meth', sentenceId: 'blk-meth-s2', type: 'cites', createdAt: 9 },
  { id: 'st-10', sourceId: 'src-knorr', blockId: 'blk-meth', sentenceId: 'blk-meth-s4', type: 'cites', createdAt: 10 },
]

/** The unfiled quote card in the Unsorted area. */
const quoteCards: QuoteCard[] = [
  { id: 'qc-1', highlightId: 'hl-haraway-1', position: { x: 1300, y: 485 } },
]

const DAY = 24 * 60 * 60 * 1000
const openedAgo: Record<string, number> = {
  'src-haraway': 0.1 * DAY,
  'src-daston': 0.3 * DAY,
  'src-latour': 1.2 * DAY,
  'src-shapin': 1.4 * DAY,
  'src-suchman': 3 * DAY,
  'src-hacking': 7 * DAY,
  'src-barad': 8 * DAY,
  'src-knorr': 14 * DAY,
  'src-collins': 16 * DAY,
  'src-mol': 21 * DAY,
}

export function sampleState(): AppState {
  const now = Date.now()
  for (const s of sources) {
    if (openedAgo[s.id] !== undefined) s.lastOpenedAt = now - openedAgo[s.id]
  }
  return {
    ...initialState,
    thesis: {
      ...initialState.thesis,
      title: 'Situated Instruments — working draft',
      lastSavedAt: Date.now() - 2 * 60 * 1000,
      onboarded: true,
    },
    sources,
    highlights: makeHighlights(),
    blocks,
    stitches,
    regions,
    quoteCards,
  }
}
