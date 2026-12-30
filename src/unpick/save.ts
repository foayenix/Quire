import { ENTITY_STORES, getDB } from '../db'
import type { Source, Thesis } from '../model/types'
import { getState, newId, setState } from '../store'
import { flushSave, switchThesis } from '../store/persist'
import type { ParsedPaper } from './parse'
import { rebuild } from './rebuild'

// Stage all entities and the immutable paper in one transaction. The active
// project is never repurposed, even if it looks empty or the disk is full.
export async function createCopy(parsed: ParsedPaper, file: File, title: string, pages: number) {
  const before = getState().thesis
  await flushSave()
  const db = await getDB()
  if (getState().thesis.id !== before.id || getState().ui.overlay !== 'unpick')
    throw Error('Workspace changed')
  const now = Date.now()
  const data = rebuild(parsed, newId, now)
  if (!data.blocks.length) throw Error('Empty document')
  const original: Source = {
    id: newId('src'),
    title,
    authors: 'Original PDF',
    year: '',
    citationKey: '@original',
    fileId: newId('file'),
    fileName: file.name,
    pageCount: pages,
    position: { x: 0, y: -290 },
  }
  const thesis: Thesis = {
    id: newId('thesis'),
    title,
    createdAt: now,
    lastSavedAt: now,
    onboarded: true,
    appearance: before.appearance,
    citationStyle: before.citationStyle,
    viewport: { x: Math.max(28, (innerWidth - 775) / 2), y: 104, zoom: Math.min(1, (innerWidth - 45) / 775) },
    unpick: { sourceId: original.id, warnings: parsed.warnings },
  }
  const values = {
    ...data,
    sources: [original, ...data.sources],
    quoteCards: [],
    highlights: [],
    regions: [],
  }
  const tx = db.transaction(['files', 'thesis', ...ENTITY_STORES], 'readwrite')
  await Promise.all([
    tx.done,
    tx.objectStore('files').add(file, original.fileId!),
    tx.objectStore('thesis').add(thesis, thesis.id),
    ...ENTITY_STORES.map((k) => tx.objectStore(k).add(values[k], thesis.id)),
  ])
  setState((s) => ({ theses: [...s.theses, thesis] }))
  await switchThesis(thesis.id)
  if (getState().thesis.id !== thesis.id) throw Error('Copy saved. Open the new project from Settings.')
}
