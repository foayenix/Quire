import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Block, Highlight, QuoteCard, Region, Source, Stitch, Thesis } from '../model/types'

/**
 * IndexedDB persistence — local-first, no backend. Each thesis is a record in
 * the 'thesis' store under its id; its entity arrays live under that same
 * thesis id in their stores. 'meta' remembers which thesis is open; imported
 * PDF blobs sit under their fileId in 'files'.
 *
 * v2 kept a single thesis under the fixed keys 'thesis' / 'all' — migrated
 * lazily on boot by persist.ts.
 */

export interface QuireDB extends DBSchema {
  thesis: { key: string; value: Thesis }
  sources: { key: string; value: Source[] }
  highlights: { key: string; value: Highlight[] }
  blocks: { key: string; value: Block[] }
  stitches: { key: string; value: Stitch[] }
  regions: { key: string; value: Region[] }
  quoteCards: { key: string; value: QuoteCard[] }
  files: { key: string; value: Blob }
  meta: { key: string; value: string }
}

const DB_NAME = 'quire'
const DB_VERSION = 3

const STORES = ['thesis', 'sources', 'highlights', 'blocks', 'stitches', 'regions', 'quoteCards', 'files', 'meta'] as const

/** The per-thesis entity stores, in the order persist.ts reads/writes them. */
export const ENTITY_STORES = ['sources', 'highlights', 'blocks', 'stitches', 'regions', 'quoteCards'] as const

let dbPromise: Promise<IDBPDatabase<QuireDB>> | null = null

export function getDB(): Promise<IDBPDatabase<QuireDB>> {
  if (!dbPromise) {
    dbPromise = openDB<QuireDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        for (const store of STORES) {
          if (!db.objectStoreNames.contains(store)) {
            db.createObjectStore(store)
          }
        }
      },
    })
  }
  return dbPromise
}
