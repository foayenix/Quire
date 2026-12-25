import { ENTITY_STORES, eraseRecordings, getDB, LibraryInUse } from '../db'
import type { Thesis } from '../model/types'
import { getState, newId, setState, setUI, subscribe } from './index'

/**
 * Autosave: everything saves as you type. A fingerprint of the data (minus
 * the save timestamp itself) guards against write loops and no-op writes.
 * Each thesis persists under its own id; 'meta' remembers which one is open.
 */

let queue: Promise<void> = Promise.resolve()
let requested = ''
const ACTIVE_KEY = 'activeThesisId'

let prior: unknown[] = []
let cached = ''
function fingerprint(): string {
  const s = getState()
  const refs = [s.thesis, s.sources, s.highlights, s.blocks, s.stitches, s.regions, s.quoteCards, s.voiceNotes]
  if (refs.every((x, i) => x === prior[i])) return cached
  prior = refs
  const { lastSavedAt: _saved, ...thesisRest } = s.thesis
  return (cached = JSON.stringify([
    thesisRest,
    s.sources,
    s.highlights,
    s.blocks,
    s.stitches,
    s.regions,
    s.quoteCards,
    s.voiceNotes,
  ]))
}

let lastSaved = ''

function upsertThesis(list: Thesis[], t: Thesis): Thesis[] {
  return list.some((x) => x.id === t.id) ? list.map((x) => (x.id === t.id ? t : x)) : [...list, t]
}

// Serialise transactions and coalesce edits while the previous write is in flight.
async function commit() {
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
      tx.objectStore('voiceNotes').put(s.voiceNotes, s.thesis.id),
      tx.done,
    ])
    lastSaved = fp
    setState((st) => ({
      // the user may already be on another thesis by the time this lands
      thesis: st.thesis.id === s.thesis.id ? { ...st.thesis, lastSavedAt: now } : st.thesis,
      theses: upsertThesis(st.theses, savedThesis),
    }))
  } catch (error) {
    setUI({ saveFailed: true, saving: false })
    throw error
  }
}

function save() {
  const fp = fingerprint()
  if (fp === requested && !getState().ui.saveFailed) return queue
  requested = fp
  setUI({ saving: true, saveFailed: false })
  queue = queue
    .catch(() => {})
    .then(commit)
    .then(() => {
      if (lastSaved === fingerprint()) setUI({ saving: false, saveFailed: false })
    })
  return queue
}

export async function flushSave() {
  await save()
  while (lastSaved !== fingerprint()) await save()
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
    await os.put(value ?? [], legacy.id)
    // Retain legacy records until a separate backup is verified.
  }
  await tx.objectStore('thesis').put(legacy, legacy.id)
  await tx.objectStore('meta').put(JSON.stringify(legacy), 'legacy-v2')
  await tx.objectStore('thesis').delete('thesis')
  await tx.objectStore('meta').put(legacy.id, ACTIVE_KEY)
  await tx.done
}

async function loadEntities(thesisId: string) {
  const db = await getDB()
  const [sources, highlights, blocks, stitches, regions, quoteCards, voiceNotes] = await Promise.all([
    db.get('sources', thesisId),
    db.get('highlights', thesisId),
    db.get('blocks', thesisId),
    db.get('stitches', thesisId),
    db.get('regions', thesisId),
    db.get('quoteCards', thesisId),
    db.get('voiceNotes', thesisId),
  ])
  return {
    sources: sources ?? [],
    highlights: highlights ?? [],
    blocks: blocks ?? [],
    stitches: stitches ?? [],
    regions: regions ?? [],
    quoteCards: quoteCards ?? [],
    voiceNotes: voiceNotes ?? [],
  }
}

/** UI slate cleared when a different canvas takes the table. */
function freshUI(thesis: Thesis) {
  setUI({
    view: 'canvas' as const,
    onboardingStep: null,
    returnToDesk: undefined,
    readerOrigin: undefined,
    libraryQuery: undefined,
    draftTarget: undefined,
    focusMode: false,
    readerSourceId: null,
    savedViewport: null,
    activeTool: null,
    selection: null,
    panel: null,
    overlay: matchMedia('(max-width:720px)').matches ? 'desk' : null,
    dark: thesis.appearance === 'dark',
    zoom: thesis.viewport.zoom,
    dragCite: null,
    editingBlockId: null,
    focusObjectId: null,
    readerHighlightId: null,
    voiceFocus: undefined,
    links: { found: {} },
    papers: { found: {} },
    judging: undefined,
    findings: [],
    reviewBusy: false,
    importDraft: null,
  })
}

/** Begin a new, empty thesis and open its canvas. */
export async function createThesis() {
  if (
    !(await flushSave().then(
      () => true,
      () => false,
    ))
  )
    return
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
    voiceNotes: [],
    theses: upsertThesis(st.theses, thesis),
  }))
  freshUI(thesis)
  setUI({ toast: 'New thesis created. Click its title to name it.' })
  await save().catch(() => {})
}

/** Put one thesis away and take out another. */
export async function switchThesis(id: string) {
  if (getState().thesis.id === id) {
    setUI({ view: 'canvas' })
    return
  }
  if (
    !(await flushSave().then(
      () => true,
      () => false,
    ))
  )
    return
  try {
    const db = await getDB()
    const thesis = await db.get('thesis', id)
    if (!thesis) {
      setUI({ toast: 'That thesis has gone missing from the shelf.' })
      return
    }
    const entities = await loadEntities(id)
    lastSaved = requested = JSON.stringify([
      { ...thesis, lastSavedAt: undefined },
      entities.sources,
      entities.highlights,
      entities.blocks,
      entities.stitches,
      entities.regions,
      entities.quoteCards,
      entities.voiceNotes,
    ])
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
  if (getState().thesis.id === id) return
  try {
    const db = await getDB()
    const spoken = (await db.get('voiceNotes', id)) ?? []
    const tx = db.transaction(['thesis', ...ENTITY_STORES], 'readwrite')
    await Promise.all([
      tx.objectStore('thesis').delete(id),
      ...ENTITY_STORES.map((store) => tx.objectStore(store).delete(id)),
      tx.done,
    ])
    await eraseRecordings(spoken)
    setState((st) => ({ theses: st.theses.filter((t) => t.id !== id) }))
    setUI({ toast: 'Taken off the shelf. Its sources and stitches went with it.' })
  } catch {
    setUI({ toast: 'The shelf is unreachable just now — try again in a moment.' })
  }
}

/** Load the saved theses (if any), then start autosaving. */
export async function initPersistence() {
  if (!navigator.locks) return hydrate()
  // One writer across browser tabs and installed windows. Never steal a live lock.
  window.addEventListener('pageshow', (event) => {
    // A previously cached page has already released its writer lock.
    if (event.persisted) location.reload()
  })
  await navigator.locks.request('tokasi-writer', { ifAvailable: true }, async (lock) => {
    if (!lock) {
      setUI({ startupError: 'This workspace is already open. Close the other Tokasi window, then try again.' })
      return
    }
    await hydrate()
    await new Promise<void>((resolve) => window.addEventListener('pagehide', () => resolve(), { once: true }))
  })
}

async function hydrate() {
  try {
    await migrateLegacy()
    const db = await getDB()
    const theses = await db.getAll('thesis')
    const previous = await db.get('meta', 'build')
    if (previous !== __BUILD__ && theses.length) {
      const { checkpoint } = await import('./vault')
      await checkpoint(previous || 'Quire')
    }
    await db.put('meta', __BUILD__, 'build')
    const activeId = await db.get('meta', ACTIVE_KEY)
    const active = theses.find((t) => t.id === activeId) ?? theses[0]
    if (active) {
      const entities = await loadEntities(active.id)
      setState({ thesis: active, theses, ...entities })
      const empty = !entities.blocks.length && !entities.sources.length
      setUI({ dark: active.appearance === 'dark', onboardingStep: !active.onboarded && empty ? 1 : null })
    } else {
      setState((s) => ({ theses: [s.thesis] }))
      setUI({ onboardingStep: 1 })
    }
  } catch (error) {
    setUI({
      startupError:
        error instanceof LibraryInUse
          ? 'An older Tokasi or Quire window is still open. Close it, then try again. Your library has not been changed.'
          : 'Could not open or safeguard your local library. Your existing records have been left in place. Check available storage and browser permissions, then retry.',
    })
    return
  }
  if (!getState().ui.onboardingStep && matchMedia('(max-width:720px)').matches) setUI({ overlay: 'desk' })
  if (new URLSearchParams(location.search).has('account')) setUI({ overlay: 'vault' })
  lastSaved = requested = fingerprint()
  setState({ hydrated: true })
  subscribe(() => {
    if (fingerprint() !== requested) void save().catch(() => {})
  })
  window.addEventListener('beforeunload', (e) => {
    if (getState().ui.saveFailed || fingerprint() !== lastSaved) {
      e.preventDefault()
      e.returnValue = true
    }
  })
}
