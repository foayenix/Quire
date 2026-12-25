import { z } from 'zod'
import { ENTITY_STORES, getDB } from '../db'
import { getState, newId, setState } from './index'
import { flushSave, switchThesis } from './persist'

const id = z.string().min(1).max(240)
const text = z.string(),
  n = z.number(),
  xy = z.object({ x: n, y: n })
const project = z.object({
  thesis: z.object({
    id,
    title: text,
    appearance: z.enum(['light', 'dark']),
    citationStyle: z.enum(['chicago', 'mla', 'apa']),
    viewport: xy.extend({ zoom: n.positive() }),
    lastSavedAt: n.nullable(),
    onboarded: z.boolean(),
    nextStep: text.optional(),
    dismissedPrompts: z.array(text).max(200).optional(),
    lastBlock: id.optional(),
    createdAt: n.optional(),
    canvasSnap: z.boolean().optional(),
    canvasGrid: z.boolean().optional(),
    exportFormat: z.enum(['docx', 'latex', 'pdf']).optional(),
  }),
  sources: z.array(
    z.object({
      id,
      title: text,
      authors: text,
      year: text,
      citationKey: text,
      position: xy,
      publisher: text.optional(),
      journal: text.optional(),
      fileName: text.optional(),
      fileId: id.optional(),
      pageCount: n.optional(),
      region: id.optional(),
      lastOpenedAt: n.optional(),
      lastPage: n.int().positive().optional(),
      unread: z.boolean().optional(),
      foundFor: text.optional(),
      doi: text.optional(),
      csl: z.record(text, z.unknown()).optional(),
    }),
  ),
  highlights: z.array(
    z.object({
      id,
      sourceId: id,
      page: n,
      text,
      section: text.optional(),
      note: text.optional(),
      rects: z.array(z.array(n)).optional(),
    }),
  ),
  blocks: z.array(
    z.object({
      id,
      kicker: text,
      passageId: id.optional(),
      voiceNoteId: id.optional(),
      sentences: z.array(z.object({ id, text })),
      position: xy,
      width: n,
      spineIndex: n.nullable(),
      region: id.optional(),
      wordCount: n.optional(),
      reserved: z.boolean().optional(),
    }),
  ),
  stitches: z.array(
    z.object({
      id,
      sourceId: id,
      highlightId: id.optional(),
      blockId: id,
      sentenceId: id,
      type: z.enum(['cites', 'supports', 'contradicts']),
      createdAt: n,
      reviewText: text.optional(),
    }),
  ),
  regions: z.array(z.object({ id, label: text, position: xy })),
  quoteCards: z.array(z.object({ id, highlightId: id, position: xy })),
  // Absent from version 1 archives and from recovery points made before voice notes.
  voiceNotes: z
    .array(
      z.object({
        id,
        createdAt: n,
        seconds: n,
        fileId: id.optional(),
        name: text.optional(),
        text,
        heard: text.optional(),
        sourceId: id.optional(),
        page: n.optional(),
        highlightId: id.optional(),
        position: xy.optional(),
      }),
    )
    .default([]),
})
// A restored blob is played back with this type, so accept nothing but audio.
const audio = z.string().regex(/^audio\/[\w.+-]+(;\s*codecs=[\w.,"-]+)?$/)
const schema = z.object({
  format: z.literal('tokasi'),
  version: z.union([z.literal(1), z.literal(2)]),
  created: n,
  build: text,
  projects: z.array(project).min(1),
  files: z.array(z.object({ id, size: n.int().positive(), hash: text, type: audio.optional() })),
})
type Project = z.infer<typeof project>
function checked(p: Project) {
  for (const key of ENTITY_STORES)
    if (new Set(p[key].map((v) => v.id)).size !== p[key].length) throw Error('Duplicate records')
  const sources = new Set(p.sources.map((s) => s.id))
  const highlights = new Map(p.highlights.map((h) => [h.id, h.sourceId]))
  if (
    p.highlights.some((h) => !sources.has(h.sourceId)) ||
    p.quoteCards.some((q) => !highlights.has(q.highlightId))
  )
    throw Error('Unlinked highlight')
  for (const s of p.stitches) {
    if (
      !sources.has(s.sourceId) ||
      (s.highlightId && highlights.get(s.highlightId) !== s.sourceId) ||
      !p.blocks.some((b) => b.id === s.blockId && b.sentences.some((t) => t.id === s.sentenceId))
    )
      throw Error('Broken citation in backup')
  }
  return p
}
// Quire could store a link to a sentence deleted while its link menu was open. Such a link shows nowhere,
// so copies leave it out. The library's own records are not changed here.
function attached(p: Project): Project {
  const sentences = new Map(p.blocks.map((b) => [b.id, new Set(b.sentences.map((t) => t.id))]))
  // A voice note outlives whatever it was about.
  const sources = new Set(p.sources.map((s) => s.id))
  const passages = new Map(p.highlights.map((h) => [h.id, h.sourceId]))
  return {
    ...p,
    stitches: p.stitches.filter((s) => sentences.get(s.blockId)?.has(s.sentenceId)),
    voiceNotes: p.voiceNotes.map((v) => {
      if (v.sourceId && !sources.has(v.sourceId))
        return { ...v, sourceId: undefined, page: undefined, highlightId: undefined }
      if (v.highlightId && passages.get(v.highlightId) !== v.sourceId) return { ...v, highlightId: undefined }
      return v
    }),
  }
}
async function collect() {
  const db = await getDB()
  const all = await db.getAll('thesis')
  return Promise.all(
    all.map(async (thesis) => {
      const entries = await Promise.all(ENTITY_STORES.map(async (k) => [k, (await db.get(k, thesis.id)) ?? []]))
      return checked(attached(project.parse({ thesis, ...Object.fromEntries(entries) })))
    }),
  )
}
// Previous release snapshots share immutable PDF blobs. Never mutate a file under an existing ID.
export async function checkpoint(build: string) {
  const projects = await collect()
  if (!projects.length) return
  const db = await getDB()
  const tx = db.transaction('meta', 'readwrite')
  const old = await tx.store.get('previous')
  if (old) await tx.store.put(old, 'older')
  await tx.store.put(JSON.stringify({ build, created: Date.now(), projects }), 'previous')
  await tx.done
}
export async function snapshots() {
  const db = await getDB()
  return Promise.all(
    ['previous', 'older'].map(async (key) => {
      const raw = await db.get('meta', key)
      if (!raw) return null
      return z.object({ build: text, created: n, projects: z.array(project) }).parse(JSON.parse(raw))
    }),
  )
}
async function hash(data: Blob) {
  const digest = await crypto.subtle.digest('SHA-256', await data.arrayBuffer())
  return Array.from(new Uint8Array(digest), (v) => v.toString(16).padStart(2, '0')).join('')
}
// Version 1 held PDFs only. Older releases refuse version 2 by its header rather than dropping recordings.
const magic = 'TOKASI02'
const readable = /^TOKASI0[12]$/
const headerSize = 80
export async function backupBlob() {
  await flushSave()
  const db = await getDB()
  const projects = await collect()
  if (!projects.length) throw Error('Create or open a project before backing up.')
  const files = [],
    chunks: Blob[] = []
  for (const id of new Set(projects.flatMap((p) => p.sources.flatMap((s) => (s.fileId ? [s.fileId] : []))))) {
    const blob = await db.get('files', id)
    if (!blob) throw Error('A PDF is missing. Backup stopped to avoid making an incomplete copy.')
    files.push({ id, size: blob.size, hash: await hash(blob) })
    chunks.push(blob)
  }
  for (const id of new Set(projects.flatMap((p) => p.voiceNotes.flatMap((v) => (v.fileId ? [v.fileId] : []))))) {
    const blob = await db.get('files', id)
    if (!blob)
      throw Error('A voice recording is missing. Backup stopped to avoid making an incomplete copy.')
    files.push({ id, size: blob.size, hash: await hash(blob), type: blob.type })
    chunks.push(blob)
  }
  const manifest = new Blob([
    JSON.stringify({ format: 'tokasi', version: 2, created: Date.now(), build: __BUILD__, projects, files }),
  ])
  if (manifest.size > 64 * 1024 * 1024)
    throw Error('This library exceeds the 64 MB text limit. PDF sizes are separate.')
  const header = magic + String(manifest.size).padStart(8, '0') + (await hash(manifest))
  return new Blob([header, manifest, ...chunks], { type: 'application/octet-stream' })
}
export async function inspect(blob: Blob) {
  const header = await blob.slice(0, headerSize).text()
  if (!readable.test(header.slice(0, 8)))
    throw Error(
      header.startsWith('TOKASI')
        ? 'This backup comes from a newer Tokasi. Update the app, then try again.'
        : 'Choose a .tokasi backup file.',
    )
  const size = Number(header.slice(8, 16))
  if (!Number.isSafeInteger(size) || size <= 0 || size > 64 * 1024 * 1024) throw Error('Invalid backup header.')
  let at = headerSize + size
  const manifest = blob.slice(headerSize, at)
  if ((await hash(manifest)) !== header.slice(16)) throw Error('Backup verification failed. No data changed.')
  const data = schema.parse(JSON.parse(await manifest.text()))
  const files = new Map<string, Blob>()
  for (const f of data.files) {
    const file = blob.slice(at, at + f.size, f.type ?? 'application/pdf')
    if (f.size !== file.size || files.has(f.id) || (await hash(file)) !== f.hash)
      throw Error('Damaged or missing PDF or recording. Restore cancelled.')
    files.set(f.id, file)
    at += f.size
  }
  if (at !== blob.size) throw Error('Unexpected data after the backup.')
  for (const p of data.projects) {
    checked(p)
    if (p.sources.some((s) => s.fileId && !files.has(s.fileId))) throw Error('Missing PDF in archive.')
    if (p.voiceNotes.some((v) => v.fileId && !files.has(v.fileId)))
      throw Error('Missing voice recording in archive.')
  }
  return { ...data, files }
}
export type Backup = Awaited<ReturnType<typeof inspect>>
export async function restore(projects: Project[], files?: Map<string, Blob>) {
  await flushSave()
  const db = await getDB()
  const ids = new Map<string, string>()
  for (const p of projects)
    for (const s of checked(p).sources)
      if (s.fileId) {
        if (files) {
          if (!files.has(s.fileId)) throw Error('Missing attachment')
          ids.set(s.fileId, newId('file'))
        } else if (!(await db.getKey('files', s.fileId))) throw Error('The local snapshot is missing a PDF.')
      }
  // Deleting a recording removes it for good, so a recovery point may bring back only the words.
  const gone = new Set<string>()
  for (const v of projects.flatMap((p) => p.voiceNotes))
    if (v.fileId) {
      if (files) ids.set(v.fileId, newId('file'))
      else if (!(await db.getKey('files', v.fileId))) gone.add(v.fileId)
    }
  const copies = projects.map((p) => ({
    ...p,
    thesis: {
      ...p.thesis,
      id: newId('thesis'),
      title: (p.thesis.title || 'Untitled') + ' (restored)',
      onboarded: true,
      lastSavedAt: Date.now(),
    },
    sources: p.sources.map((s) => (s.fileId && files ? { ...s, fileId: ids.get(s.fileId) } : s)),
    voiceNotes: p.voiceNotes.map((v) =>
      !v.fileId ? v : { ...v, fileId: gone.has(v.fileId) ? undefined : files ? ids.get(v.fileId) : v.fileId },
    ),
  }))
  const tx = db.transaction(['thesis', 'files', ...ENTITY_STORES], 'readwrite')
  const writes: Promise<unknown>[] = [tx.done]
  try {
    for (const [old, key] of ids) writes.push(tx.objectStore('files').add(files!.get(old)!, key))
    for (const p of copies) {
      writes.push(tx.objectStore('thesis').add(p.thesis, p.thesis.id))
      for (const key of ENTITY_STORES) writes.push(tx.objectStore(key).add(p[key], p.thesis.id))
    }
    await Promise.all(writes)
  } catch (e) {
    try {
      tx.abort()
    } catch {
      /* transaction already aborted */
    }
    throw e
  }
  setState({ theses: [...getState().theses, ...copies.map((p) => p.thesis)] })
  await switchThesis(copies[0].thesis.id)
}
