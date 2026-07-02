import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Block, Highlight, QuoteCard, Region, Source, Stitch, Thesis } from '../model/types'

/**
 * IndexedDB persistence — local-first, no backend. Entity arrays live under
 * the fixed key 'all' in their stores; the thesis under 'thesis'; imported
 * PDF blobs under their fileId in 'files'.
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
}

const DB_NAME = 'quire'
const DB_VERSION = 2

const STORES = ['thesis', 'sources', 'highlights', 'blocks', 'stitches', 'regions', 'quoteCards', 'files'] as const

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
