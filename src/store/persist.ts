import { ENTITY_STORES, getDB } from '../db'
import type { Thesis } from '../model/types'
import { getState, newId, setState, setUI, subscribe } from './index'

/**
 * Autosave: everything saves as you type. A fingerprint of the data (minus
 * the save timestamp itself) guards against write loops and no-op writes.
 * Each thesis persists under its own id; 'meta' remembers which one is open.
 */

const SAVE_DEBOUNCE = 800
const ACTIVE_KEY = 'activeThesisId'

function fingerprint(): string {
  const s = getState()
  const { lastSavedAt: _saved, ...thesisRest } = s.thesis
  return JSON.stringify([thesisRest, s.sources, s.highlights, s.blocks, s.stitches, s.regions, s.quoteCards])
}

let lastSaved = ''
let timer: ReturnType<typeof setTimeout> | null = null

function upsertThesis(list: Thesis[], t: Thesis): Thesis[] {
  return list.some((x) => x.id === t.id) ? list.map((x) => (x.id === t.id ? t : x)) : [...list, t]
}

async function save() {
  const fp = fingerprint()
  if (fp === lastSaved) return
  const s = getState()
  const now = Date.now()
  const savedThesis = { ...s.thesis, lastSavedAt: now }
  try {
    const db = await getDB()
    const tx = db.transaction(['thesis', 'meta', ...ENTITY_STORES], 'readwrite')
    await Promise.all([
      tx.objectStore('thesis').put(savedThesis, s.thesis.id),
      tx.objectStore('meta').put(s.thesis.id, ACTIVE_KEY),
      tx.objectStore('sources').put(s.sources, s.thesis.id),
      tx.objectStore('highlights').put(s.highlights, s.thesis.id),
      tx.objectStore('blocks').put(s.blocks, s.thesis.id),
      tx.objectStore('stitches').put(s.stitches, s.thesis.id),
      tx.objectStore('regions').put(s.regions, s.thesis.id),
      tx.objectStore('quoteCards').put(s.quoteCards, s.thesis.id),
      tx.done,
    ])
    lastSaved = fp
    setState((st) => ({
      // the user may already be on another thesis by the time this lands
      thesis: st.thesis.id === s.thesis.id ? { ...st.thesis, lastSavedAt: now } : st.thesis,
      theses: upsertThesis(st.theses, savedThesis),
    }))
  } catch {
    // storage being unavailable is quiet; the session state still stands
  }
}

/** Write anything pending right now — called before leaving a thesis. */
export async function flushSave() {
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
  await save()
}

/** v2 kept one thesis under fixed keys 'thesis'/'all' — move it under its id. */
async function migrateLegacy() {
  const db = await getDB()
  const legacy = await db.get('thesis', 'thesis')
  if (!legacy) return
  const tx = db.transaction(['thesis', 'meta', ...ENTITY_STORES], 'readwrite')
  for (const store of ENTITY_STORES) {
    const os = tx.objectStore(store)
    const value = await os.get('all')
    if (value) await os.put(value, legacy.id)
    await os.delete('all')
  }
  await tx.objectStore('thesis').put(legacy, legacy.id)
  await tx.objectStore('thesis').delete('thesis')
  await tx.objectStore('meta').put(legacy.id, ACTIVE_KEY)
  await tx.done
}

async function loadEntities(thesisId: string) {
  const db = await getDB()
  const [sources, highlights, blocks, stitches, regions, quoteCards] = await Promise.all([
    db.get('sources', thesisId),
    db.get('highlights', thesisId),
    db.get('blocks', thesisId),
    db.get('stitches', thesisId),
    db.get('regions', thesisId),
    db.get('quoteCards', thesisId),
  ])
  return {
    sources: sources ?? [],
    highlights: highlights ?? [],
    blocks: blocks ?? [],
    stitches: stitches ?? [],
    regions: regions ?? [],
    quoteCards: quoteCards ?? [],
  }
}

/** UI slate cleared when a different canvas takes the table. */
function freshUI(thesis: Thesis) {
  setUI({
    view: 'canvas' as const,
    readerSourceId: null,
    savedViewport: null,
    activeTool: null,
    selection: null,
    panel: null,
    overlay: null,
    dark: thesis.appearance === 'dark',
    zoom: thesis.viewport.zoom,
    dragCite: null,
    editingBlockId: null,
    focusObjectId: null,
    readerHighlightId: null,
    findings: [],
    reviewBusy: false,
    reviewFingerprint: null,
    importDraft: null,
  })
}

/** Begin a new, empty thesis and open its canvas. */
export async function createThesis() {
  await flushSave()
  const s = getState()
  const thesis: Thesis = {
    id: newId('thesis'),
    title: '',
    citationStyle: s.thesis.citationStyle,
    appearance: s.thesis.appearance,
    viewport: { x: 0, y: 0, zoom: 1 },
    lastSavedAt: null,
    // the tour ran on the very first canvas; a second one starts working
    onboarded: true,
    canvasSnap: s.thesis.canvasSnap,
    canvasGrid: s.thesis.canvasGrid,
    exportFormat: s.thesis.exportFormat,
    createdAt: Date.now(),
  }
  setState((st) => ({
    thesis,
    sources: [],
    highlights: [],
    blocks: [],
    stitches: [],
    regions: [],
    quoteCards: [],
    theses: upsertThesis(st.theses, thesis),
  }))
  freshUI(thesis)
  setUI({ toast: 'A new quire, unbound. Click the title to name it.' })
  lastSaved = ''
  await save()
}

/** Put one thesis away and take out another. */
export async function switchThesis(id: string) {
  if (getState().thesis.id === id) {
    setUI({ view: 'canvas' })
    return
  }
  await flushSave()
  try {
    const db = await getDB()
    const thesis = await db.get('thesis', id)
    if (!thesis) {
      setUI({ toast: 'That thesis has gone missing from the shelf.' })
      return
    }
    const entities = await loadEntities(id)
    setState({ thesis, ...entities })
    freshUI(thesis)
    lastSaved = fingerprint()
    await db.put('meta', id, ACTIVE_KEY)
  } catch {
    setUI({ toast: 'The shelf is unreachable just now — try again in a moment.' })
  }
}

/** Take a thesis off the shelf for good — its canvas and stitches go with it. */
export async function deleteThesis(id: string) {
  const s = getState()
  if (s.thesis.id === id) {
    // step onto another canvas first (or a fresh one, if this was the last)
    const remaining = s.theses.filter((t) => t.id !== id)
    if (remaining.length) await switchThesis(remaining[0].id)
    else await createThesis()
  }
  try {
    const db = await getDB()
    const tx = db.transaction(['thesis', ...ENTITY_STORES], 'readwrite')
    await Promise.all([
      tx.objectStore('thesis').delete(id),
      ...ENTITY_STORES.map((store) => tx.objectStore(store).delete(id)),
      tx.done,
    ])
    setState((st) => ({ theses: st.theses.filter((t) => t.id !== id) }))
    setUI({ toast: 'Taken off the shelf. Its sources and stitches went with it.' })
  } catch {
    setUI({ toast: 'The shelf is unreachable just now — try again in a moment.' })
  }
}

/** Load the saved theses (if any), then start autosaving. */
export async function initPersistence() {
  try {
    await migrateLegacy()
    const db = await getDB()
    const theses = await db.getAll('thesis')
    const activeId = await db.get('meta', ACTIVE_KEY)
    const active = theses.find((t) => t.id === activeId) ?? theses[0]
    if (active) {
      const entities = await loadEntities(active.id)
      setState({ thesis: active, theses, ...entities })
      setUI({
        dark: active.appearance === 'dark',
        onboardingStep: active.onboarded ? null : 1,
      })
      lastSaved = fingerprint()
    } else {
      setState((st) => ({ theses: [st.thesis] }))
      setUI({ onboardingStep: 1 })
    }
  } catch {
    setUI({ onboardingStep: 1 })
  }
  setState({ hydrated: true })

  subscribe(() => {
    if (!getState().hydrated) return
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => void save(), SAVE_DEBOUNCE)
  })
}
