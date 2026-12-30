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
    unpick: z
      .object({
        sourceId: id,
        warnings: z.array(text),
        board: z
          .object({
            sentenceId: id,
            sourceId: id.optional(),
            sources: z.array(id).max(4).optional(),
            passages: z.array(id).max(3).optional(),
          })
          .optional(),
      })
      .optional(),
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
      reference: z.object({ key: text, raw: text }).optional(),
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
      page: n.int().positive().optional(),
      sentences: z.array(
        z.object({
          id,
          text,
          extraction: z
            .object({
              original: text,
              unmatched: z.array(text),
              anchors: z
                .array(z.object({ start: n.int().nonnegative(), marker: text, sourceIds: z.array(id) }))
                .optional(),
            })
            .optional(),
        }),
      ),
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
      origin: z.object({ marker: text, inferred: text.optional() }).optional(),
      check: z
        .object({
          verdict: z.enum(['supports', 'contradicts', 'insufficient']),
          text,
          passage: text,
          checkedAt: n,
        })
        .optional(),
    }),
  ),
  regions: z.array(z.object({ id, label: text, position: xy })),
  quoteCards: z.array(z.object({ id, highlightId: id, position: xy })),
})
const schema = z.object({
  format: z.literal('tokasi'),
  version: z.union([z.literal(1), z.literal(2)]),
  created: n,
  build: text,
  projects: z.array(project).min(1),
  files: z.array(z.object({ id, size: n.int().positive(), hash: text })),
})
type Project = z.infer<typeof project>
function checked(p: Project) {
  for (const key of ENTITY_STORES)
    if (new Set(p[key].map((v) => v.id)).size !== p[key].length) throw Error('Duplicate records')
  if (p.thesis.unpick && !p.sources.some((s) => s.id === p.thesis.unpick?.sourceId && s.fileId))
    throw Error('Missing original paper in the reconstructed project.')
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
  return { ...p, stitches: p.stitches.filter((s) => sentences.get(s.blockId)?.has(s.sentenceId)) }
}
async function collect() {
  const db = await getDB()
  const all = await db.getAll('thesis')
  return Promise.all(
    all.map(async (thesis) => {
      const entries = await Promise.all(
        ENTITY_STORES.map(async (k) => [k, (await db.get(k, thesis.id)) ?? []]),
      )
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
const legacyMagic = 'TOKASI01'
const unpickMagic = 'TOKASI02'
const headerSize = 80
export async function backupBlob() {
  await flushSave()
  const db = await getDB()
  const projects = await collect()
  if (!projects.length) throw Error('Create or open a project before backing up.')
  // Restore opens the first copy. Preserve the current paper across a round trip.
  const active = getState().thesis.id
  projects.sort((a, b) => Number(b.thesis.id === active) - Number(a.thesis.id === active))
  const files = [],
    chunks: Blob[] = []
  for (const id of new Set(projects.flatMap((p) => p.sources.flatMap((s) => (s.fileId ? [s.fileId] : []))))) {
    const blob = await db.get('files', id)
    if (!blob) throw Error('A PDF is missing. Backup stopped to avoid making an incomplete copy.')
    files.push({ id, size: blob.size, hash: await hash(blob) })
    chunks.push(blob)
  }
  // Earlier clients discard fields they do not recognise. Refuse a lossy
  // downgrade, while keeping archives of ordinary libraries compatible.
  const version = projects.some((p) => p.thesis.unpick) ? 2 : 1
  const magic = version === 2 ? unpickMagic : legacyMagic
  const manifest = new Blob([
    JSON.stringify({ format: 'tokasi', version, created: Date.now(), build: __BUILD__, projects, files }),
  ])
  if (manifest.size > 64 * 1024 * 1024)
    throw Error('This library exceeds the 64 MB text limit. PDF sizes are separate.')
  const header = magic + String(manifest.size).padStart(8, '0') + (await hash(manifest))
  return new Blob([header, manifest, ...chunks], { type: 'application/octet-stream' })
}
export async function inspect(blob: Blob) {
  const header = await blob.slice(0, headerSize).text()
  const version = header.startsWith(unpickMagic) ? 2 : header.startsWith(legacyMagic) ? 1 : 0
  if (!version) throw Error('Choose a Tokasi version 1 or 2 archive.')
  const size = Number(header.slice(8, 16))
  if (!Number.isSafeInteger(size) || size <= 0 || size > 64 * 1024 * 1024)
    throw Error('Invalid backup header.')
  let at = headerSize + size
  const manifest = blob.slice(headerSize, at)
  if ((await hash(manifest)) !== header.slice(16)) throw Error('Backup verification failed. No data changed.')
  const data = schema.parse(JSON.parse(await manifest.text()))
  if (data.version !== version) throw Error('Mismatched archive version.')
  const files = new Map<string, Blob>()
  for (const f of data.files) {
    const pdf = blob.slice(at, at + f.size, 'application/pdf')
    if (f.size !== pdf.size || files.has(f.id) || (await hash(pdf)) !== f.hash)
      throw Error('Damaged or missing PDF. Restore cancelled.')
    files.set(f.id, pdf)
    at += f.size
  }
  if (at !== blob.size) throw Error('Unexpected data after the backup.')
  for (const p of data.projects) {
    checked(p)
    if (p.sources.some((s) => s.fileId && !files.has(s.fileId))) throw Error('Missing PDF in archive.')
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
