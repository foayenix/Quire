import { openDB, type DBSchema, type IDBPDatabase } from 'idb'

/**
 * IndexedDB wrapper for Quire's local-first persistence.
 * Entities per the handoff README "State Management" section.
 */

export interface QuireDB extends DBSchema {
  thesis: { key: string; value: Record<string, unknown> }
  sources: { key: string; value: Record<string, unknown> }
  highlights: { key: string; value: Record<string, unknown> }
  blocks: { key: string; value: Record<string, unknown> }
  stitches: { key: string; value: Record<string, unknown> }
  regions: { key: string; value: Record<string, unknown> }
  files: { key: string; value: Blob }
}

const DB_NAME = 'quire'
const DB_VERSION = 1

let dbPromise: Promise<IDBPDatabase<QuireDB>> | null = null

export function getDB(): Promise<IDBPDatabase<QuireDB>> {
  if (!dbPromise) {
    dbPromise = openDB<QuireDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        for (const store of [
          'thesis',
          'sources',
          'highlights',
          'blocks',
          'stitches',
          'regions',
          'files',
        ] as const) {
          if (!db.objectStoreNames.contains(store)) {
            db.createObjectStore(store)
          }
        }
      },
    })
  }
  return dbPromise
}
