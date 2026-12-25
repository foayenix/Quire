import { openDB, type DBSchema } from 'idb'
import { getDB } from '../db'
import { spineBlocks } from '../model/derive'
import type { Highlight, Source, Stitch } from '../model/types'
import { getState, newId, setState, setUI, type LinkSuggestion } from '../store'
import type { LinkReply, LinkRequest } from './model'
import { squash, type PaperPassage } from './passages'

/**
 * Suggested links, found on this device. A small model measures which passages in the writer's own papers are
 * about the same thing as a sentence. It cannot tell support from contradiction: in our tests on scientific
 * claims, small models that try were wrong more often than right about contradiction. So it only points, and the
 * writer decides after reading the passage in place.
 */

const SIZE = 384
/** Change this whenever the model or the way papers are split changes, and papers are read again. */
const VERSION = 2
/** Below this, passages share a subject at best. */
const CLOSE = 0.45
const SHOWN = 4
const PER_PAPER = 2
const BATCH = 16

export const linksOn = () => localStorage.getItem('tokasi-links') === 'yes'
export const setLinksOn = (on: boolean) => localStorage.setItem('tokasi-links', on ? 'yes' : 'no')

let worker: Worker | undefined
let idle: ReturnType<typeof setTimeout> | undefined
function release() {
  worker?.terminate()
  worker = undefined
}
function measure(texts: string[], downloading: (percent: number) => void) {
  clearTimeout(idle)
  worker ??= new Worker(new URL('./links.worker.ts', import.meta.url), { type: 'module' })
  const current = worker
  return new Promise<Float32Array>((resolve, reject) => {
    current.onmessage = ({ data }: MessageEvent<LinkReply>) => {
      if (data.type === 'downloading') downloading(data.progress)
      else if (data.type === 'done') resolve(data.vectors)
      else reject(Error('The matching model could not be loaded. Check your connection and storage space, then try again.'))
    }
    current.onerror = () => {
      release()
      reject(Error('Matching stopped. Try again.'))
    }
    current.postMessage({ texts } satisfies LinkRequest)
  }).finally(() => {
    idle = setTimeout(release, 120000)
  })
}

/**
 * What has been read so far, kept apart from the library: it can always be made again, so it never belongs in a
 * backup and can never put the library at risk.
 */
interface ReadPaper {
  version: number
  passages: PaperPassage[]
  /** Most of its pages are pictures, with no text to search */
  scanned: boolean
  /** One row of SIZE numbers per passage. Shorter than passages while a long book is part read. */
  vectors: Float32Array
}
interface LinksDB extends DBSchema {
  papers: { key: string; value: ReadPaper }
  /** Suggestions the writer turned down */
  declined: { key: string; value: number }
}
let opened: ReturnType<typeof openDB<LinksDB>> | undefined
const index = () =>
  (opened ??= openDB<LinksDB>('tokasi-links', 1, {
    upgrade(db) {
      db.createObjectStore('papers')
      db.createObjectStore('declined')
    },
  }))

type Progress = (label: string, percent?: number) => void

async function readPaper(source: Source, progress: Progress, wanted: () => boolean): Promise<ReadPaper | undefined> {
  const fileId = source.fileId!
  const db = await index()
  let paper = await db.get('papers', fileId)
  const label = 'Reading “' + source.title + '”'
  if (paper?.version !== VERSION) {
    const blob = await (await getDB()).get('files', fileId)
    if (!blob) return
    progress(label, 0)
    const { readPages } = await import('./readPages')
    paper = { version: VERSION, ...(await readPages(blob)), vectors: new Float32Array() }
    await db.put('papers', paper, fileId)
  }
  const { passages } = paper
  let since = 0
  while (paper.vectors.length < passages.length * SIZE) {
    if (!wanted()) return
    const from = paper.vectors.length / SIZE
    progress(label, Math.floor((from / passages.length) * 100))
    const more = await measure(
      passages.slice(from, from + BATCH).map((p) => p.text),
      (percent) => progress('Fetching the matching model', percent),
    )
    const vectors: Float32Array = new Float32Array(paper.vectors.length + more.length)
    vectors.set(paper.vectors)
    vectors.set(more, paper.vectors.length)
    paper = { ...paper, vectors }
    // Save now and then, so closing the window in the middle of a textbook loses little.
    if (++since % 16 === 0) await db.put('papers', paper, fileId)
  }
  if (since) await db.put('papers', paper, fileId)
  return paper
}

/** Forget what was read from files the library no longer holds. */
async function tidy() {
  const db = await index()
  const files = new Set(await (await getDB()).getAllKeys('files'))
  for (const key of await db.getAllKeys('papers')) if (!files.has(key)) await db.delete('papers', key)
}

const suggestionId = (query: string, sourceId: string, text: string) =>
  [squash(query), sourceId, squash(text)].join('|')

/** A highlight that is already part of a passage, or the other way round. */
function sameWords(a: string, b: string) {
  const [x, y] = [squash(a), squash(b)]
  return !!x && !!y && (x.includes(y) || y.includes(x))
}
const highlightFor = (highlights: Highlight[], sourceId: string, page: number, text: string) =>
  highlights.find((h) => h.sourceId === sourceId && h.page === page && sameWords(h.text, text))

export interface LinkQuery {
  /** Sentence or voice note id */
  key: string
  text: string
}
/** Too short to be about anything in particular */
export const searchable = (text: string) => (text.match(/\p{L}{2,}/gu)?.length ?? 0) >= 4

/** Sentences in the draft with no citation, in reading order, loose notes last. */
export function uncited(): LinkQuery[] {
  const s = getState()
  const cited = new Set(s.stitches.map((st) => st.sentenceId))
  return [...spineBlocks(s), ...s.blocks.filter((b) => b.spineIndex === null)]
    .filter((b) => !b.reserved)
    .flatMap((b) => b.sentences)
    .filter((t) => !cited.has(t.id) && searchable(t.text))
    .map((t) => ({ key: t.id, text: t.text.trim() }))
}

let running = false
export async function findLinks(queries: LinkQuery[]) {
  if (running || !queries.length) return
  running = true
  const thesisId = getState().thesis.id
  const wanted = () => getState().thesis.id === thesisId
  const keys = queries.map((q) => q.key)
  const progress: Progress = (label, percent) => {
    if (wanted()) setUI((u) => ({ links: { ...u.links, busy: { keys, label, percent }, error: undefined } }))
  }
  progress('Getting ready')
  try {
    await tidy()
    const { sources, highlights } = getState()
    const library: Array<{ source: Source; passages: Array<PaperPassage & { highlightId?: string }>; vectors: Float32Array }> = []
    const unread: string[] = []
    for (const source of sources) {
      const own = highlights.filter((h) => h.sourceId === source.id && searchable(h.text))
      if (source.fileId) {
        const paper = await readPaper(source, progress, wanted).catch((e: unknown) => {
          // One damaged file must not stop the others, but a missing model stops them all.
          if (e instanceof Error && e.name === 'UnreadablePdf') return undefined
          throw e
        })
        if (!wanted()) return
        if (paper?.scanned) unread.push(source.id)
        if (paper?.passages.length) {
          library.push({ source, ...paper })
          continue
        }
      }
      // Without readable pages, the writer's own highlights are all there is to go on.
      if (own.length) {
        const passages = own.map((h) => ({ page: h.page, text: h.text, highlightId: h.id }))
        library.push({ source, passages, vectors: await measureAll(passages.map((p) => p.text), progress) })
      } else if (!unread.includes(source.id)) unread.push(source.id)
    }
    if (!wanted()) return
    progress('Comparing with your words')
    const asked = library.length ? await measureAll(queries.map((q) => q.text), progress) : new Float32Array()
    const declined = await declinedIds()
    const found: Record<string, { text: string; items: LinkSuggestion[] }> = {}
    for (const [i, { key, text }] of queries.entries()) {
      const items = library.length
        ? closest(asked.subarray(i * SIZE, (i + 1) * SIZE), text, library, declined)
        : []
      found[key] = { text, items: items.map((item) => ({ ...item, key })) }
      // Let the page breathe between sentences.
      if (i % 8 === 7) await new Promise((r) => setTimeout(r))
    }
    if (wanted()) setUI((u) => ({ links: { found: { ...u.links.found, ...found }, unread } }))
  } catch (e) {
    if (wanted())
      setUI((u) => ({
        links: { ...u.links, busy: undefined, error: e instanceof Error ? e.message : 'Matching stopped. Try again.' },
      }))
  } finally {
    running = false
    if (!wanted()) setUI((u) => ({ links: { ...u.links, busy: undefined } }))
  }
}

async function measureAll(texts: string[], progress: Progress) {
  const out = new Float32Array(texts.length * SIZE)
  for (let i = 0; i < texts.length; i += BATCH)
    out.set(
      await measure(texts.slice(i, i + BATCH), (percent) => progress('Fetching the matching model', percent)),
      i * SIZE,
    )
  return out
}

function closest(
  asked: Float32Array,
  query: string,
  library: Array<{ source: Source; passages: Array<PaperPassage & { highlightId?: string }>; vectors: Float32Array }>,
  declined: Set<string>,
) {
  const near: Array<{ score: number; source: Source; passage: PaperPassage & { highlightId?: string } }> = []
  for (const { source, passages, vectors } of library)
    for (let p = 0; p < passages.length; p++) {
      let score = 0
      for (let k = 0; k < SIZE; k++) score += vectors[p * SIZE + k] * asked[k]
      if (score >= CLOSE) near.push({ score, source, passage: passages[p] })
    }
  near.sort((a, b) => b.score - a.score)
  const items: Array<Omit<LinkSuggestion, 'key'>> = []
  const perPaper = new Map<string, number>()
  const texts = new Set<string>()
  for (const { source, passage } of near) {
    const words = squash(passage.text)
    const id = suggestionId(query, source.id, passage.text)
    // The same paper imported twice should not be offered twice.
    if (texts.has(words) || declined.has(id) || (perPaper.get(source.id) ?? 0) >= PER_PAPER) continue
    texts.add(words)
    perPaper.set(source.id, (perPaper.get(source.id) ?? 0) + 1)
    items.push({ id, sourceId: source.id, page: passage.page, text: passage.text, highlightId: passage.highlightId })
    if (items.length === SHOWN) break
  }
  return items
}

/** Suggestions still worth showing: the words have not changed since and the link has not been made. */
export function suggestionsFor({ key, text }: LinkQuery) {
  const s = getState()
  const result = s.ui.links.found[key]
  if (!result || result.text !== text.trim()) return undefined
  return result.items.filter((item) => {
    if (!s.sources.some((x) => x.id === item.sourceId)) return false
    return !s.stitches.some((st) => {
      if (st.sentenceId !== key || st.sourceId !== item.sourceId) return false
      const h = s.highlights.find((x) => x.id === st.highlightId)
      return !!h && h.page === item.page && sameWords(h.text, item.text)
    })
  })
}

function drop(item: LinkSuggestion) {
  setUI((u) => {
    const result = u.links.found[item.key]
    if (!result) return {}
    const items = result.items.filter((x) => x.id !== item.id)
    return { links: { ...u.links, found: { ...u.links.found, [item.key]: { ...result, items } } } }
  })
}
export async function decline(item: LinkSuggestion) {
  drop(item)
  await rememberDeclined(item.id)
}
export const rememberDeclined = async (id: string) => (await index()).put('declined', Date.now(), id)
export const declinedIds = async () => new Set(await (await index()).getAllKeys('declined'))

/** The writer has read the passage and decided. Keep it as a highlight and tie it to their words. */
export function accept(
  item: LinkSuggestion,
  type: Stitch['type'],
  passage: { text: string; page: number; rects?: number[][] },
) {
  const s = getState()
  const kept =
    s.highlights.find((h) => h.id === item.highlightId) ??
    highlightFor(s.highlights, item.sourceId, passage.page, passage.text)
  const highlight: Highlight = kept ?? { ...passage, id: newId('hl'), sourceId: item.sourceId }
  const highlights = kept ? s.highlights : [...s.highlights, highlight]
  const note = s.voiceNotes.find((v) => v.id === item.key)
  const block = s.blocks.find((b) => b.sentences.some((t) => t.id === item.key))
  if (note)
    setState({
      highlights,
      voiceNotes: s.voiceNotes.map((v) =>
        v.id === note.id ? { ...v, sourceId: item.sourceId, page: highlight.page, highlightId: highlight.id } : v,
      ),
    })
  else if (block) {
    const already = s.stitches.some((st) => st.sentenceId === item.key && st.highlightId === highlight.id)
    setState({
      highlights,
      stitches: already
        ? s.stitches
        : [
            ...s.stitches,
            {
              id: newId('st'),
              sourceId: item.sourceId,
              highlightId: highlight.id,
              blockId: block.id,
              sentenceId: item.key,
              type,
              createdAt: Date.now(),
            },
          ],
    })
  } else return false
  drop(item)
  return true
}
