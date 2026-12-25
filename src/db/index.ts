import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Block, Highlight, QuoteCard, Region, Source, Stitch, Thesis, VoiceNote } from '../model/types'

/**
 * IndexedDB persistence — local-first, no backend. Each thesis is a record in
 * the 'thesis' store under its id; its entity arrays live under that same
 * thesis id in their stores. 'meta' remembers which thesis is open; imported
 * PDF and voice recording blobs sit under their fileId in 'files'.
 *
 * v2 kept a single thesis under the fixed keys 'thesis' / 'all' — migrated
 * lazily on boot by persist.ts. v4 adds 'voiceNotes' and changes no existing record.
 */

export interface QuireDB extends DBSchema {
  thesis: { key: string; value: Thesis }
  sources: { key: string; value: Source[] }
  highlights: { key: string; value: Highlight[] }
  blocks: { key: string; value: Block[] }
  stitches: { key: string; value: Stitch[] }
  regions: { key: string; value: Region[] }
  quoteCards: { key: string; value: QuoteCard[] }
  voiceNotes: { key: string; value: VoiceNote[] }
  files: { key: string; value: Blob }
  meta: { key: string; value: string }
}

const DB_NAME = 'quire'
const DB_VERSION = 4

const STORES = ['thesis', 'sources', 'highlights', 'blocks', 'stitches', 'regions', 'quoteCards', 'voiceNotes', 'files', 'meta'] as const

/** The per-thesis entity stores, in the order persist.ts reads/writes them. */
export const ENTITY_STORES = ['sources', 'highlights', 'blocks', 'stitches', 'regions', 'quoteCards', 'voiceNotes'] as const

export class LibraryInUse extends Error {}

let dbPromise: Promise<IDBPDatabase<QuireDB>> | null = null

export function getDB(): Promise<IDBPDatabase<QuireDB>> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      openDB<QuireDB>(DB_NAME, DB_VERSION, {
        upgrade(db) {
          for (const store of STORES) {
            if (!db.objectStoreNames.contains(store)) {
              db.createObjectStore(store)
            }
          }
        },
        // A window running an older release holds the library open. Say so instead of waiting without a word.
        blocked: () => reject(new LibraryInUse()),
      }).then(resolve, reject)
    })
  }
  return dbPromise
}

/** Erase voice recordings no remaining note uses. Restored copies can share one recording. */
export async function eraseRecordings(notes: VoiceNote[]) {
  const db = await getDB()
  const kept = new Set((await db.getAll('voiceNotes')).flat().map((v) => v.fileId))
  for (const { fileId } of notes) if (fileId && !kept.has(fileId)) await db.delete('files', fileId)
}
