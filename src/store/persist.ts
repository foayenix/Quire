import { getDB } from '../db'
import { getState, setState, setUI, subscribe } from './index'

/**
 * Autosave: everything saves as you type. A fingerprint of the data (minus
 * the save timestamp itself) guards against write loops and no-op writes.
 */

const SAVE_DEBOUNCE = 800

function fingerprint(): string {
  const s = getState()
  const { lastSavedAt: _saved, ...thesisRest } = s.thesis
  return JSON.stringify([thesisRest, s.sources, s.highlights, s.blocks, s.stitches, s.regions, s.quoteCards])
}

let lastSaved = ''
let timer: ReturnType<typeof setTimeout> | null = null

async function save() {
  const fp = fingerprint()
  if (fp === lastSaved) return
  const s = getState()
  const now = Date.now()
  try {
    const db = await getDB()
    const tx = db.transaction(
      ['thesis', 'sources', 'highlights', 'blocks', 'stitches', 'regions', 'quoteCards'],
      'readwrite',
    )
    await Promise.all([
      tx.objectStore('thesis').put({ ...s.thesis, lastSavedAt: now }, 'thesis'),
      tx.objectStore('sources').put(s.sources, 'all'),
      tx.objectStore('highlights').put(s.highlights, 'all'),
      tx.objectStore('blocks').put(s.blocks, 'all'),
      tx.objectStore('stitches').put(s.stitches, 'all'),
      tx.objectStore('regions').put(s.regions, 'all'),
      tx.objectStore('quoteCards').put(s.quoteCards, 'all'),
      tx.done,
    ])
    lastSaved = fp
    setState({ thesis: { ...getState().thesis, lastSavedAt: now } })
  } catch {
    // storage being unavailable is quiet; the session state still stands
  }
}

/** Load the saved thesis (if any), then start autosaving. */
export async function initPersistence() {
  try {
    const db = await getDB()
    const thesis = await db.get('thesis', 'thesis')
    if (thesis) {
      const [sources, highlights, blocks, stitches, regions, quoteCards] = await Promise.all([
        db.get('sources', 'all'),
        db.get('highlights', 'all'),
        db.get('blocks', 'all'),
        db.get('stitches', 'all'),
        db.get('regions', 'all'),
        db.get('quoteCards', 'all'),
      ])
      setState({
        thesis,
        sources: sources ?? [],
        highlights: highlights ?? [],
        blocks: blocks ?? [],
        stitches: stitches ?? [],
        regions: regions ?? [],
        quoteCards: quoteCards ?? [],
      })
      setUI({
        dark: thesis.appearance === 'dark',
        onboardingStep: thesis.onboarded ? null : 1,
      })
      lastSaved = fingerprint()
    } else {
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
