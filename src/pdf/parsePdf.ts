import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import PdfWorker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import type { ImportDraft } from '../store'

pdfjs.GlobalWorkerOptions.workerSrc = PdfWorker

/** In-memory blobs for imported PDFs (mirrored to IndexedDB in Stage 14). */
export const pdfBlobs = new Map<string, Blob>()

function guessCitationKey(authors: string, year: string): string {
  const last = authors.split(/,|&|and/)[0].trim().split(/\s+/).pop() ?? 'source'
  return `@${last.toLowerCase().replace(/[^a-z]/g, '')}${year.replace(/\D/g, '')}`
}

/**
 * Read a dropped PDF's front matter: page count, metadata title/author, and a
 * year. The year is flagged when it comes from file metadata rather than the
 * front matter — second editions lie about their age.
 */
export async function parsePdf(file: File): Promise<Omit<ImportDraft, 'dropPosition'>> {
  const started = performance.now()
  const buf = await file.arrayBuffer()
  const task = pdfjs.getDocument({ data: buf })
  const doc = await task.promise

  let title = ''
  let authors = ''
  let year = ''
  let yearFromMetadata = false

  try {
    const meta = (await doc.getMetadata()) as unknown as { info?: Record<string, unknown> }
    const info = meta.info ?? {}
    if (typeof info.Title === 'string' && info.Title.trim().length > 3) title = info.Title.trim()
    if (typeof info.Author === 'string' && info.Author.trim()) authors = info.Author.trim()
    const created = typeof info.CreationDate === 'string' ? info.CreationDate : ''
    const m = created.match(/D:(\d{4})/)
    if (m) {
      year = m[1]
      yearFromMetadata = true
    }
  } catch {
    /* metadata is optional */
  }

  // look at the first page's text for a title guess and a printed year
  try {
    const page = await doc.getPage(1)
    const content = await page.getTextContent()
    const items = content.items as Array<{ str: string; height?: number }>
    if (!title) {
      const byHeight = [...items]
        .filter((it) => it.str.trim().length > 8)
        .sort((a, b) => (b.height ?? 0) - (a.height ?? 0))
      if (byHeight[0]) title = byHeight[0].str.trim()
    }
    const text = items.map((it) => it.str).join(' ')
    const printed = text.match(/\b(19|20)\d{2}\b/)
    if (printed) {
      year = printed[0]
      yearFromMetadata = false
    }
  } catch {
    /* a scanned PDF has no text layer — fine */
  }

  if (!title) title = file.name.replace(/\.pdf$/i, '').replace(/[-_]+/g, ' ')
  if (!year) {
    year = 'n.d.'
    yearFromMetadata = true
  }

  const draft: Omit<ImportDraft, 'dropPosition'> = {
    fileName: file.name,
    fileSize: file.size,
    pageCount: doc.numPages,
    parseMs: Math.max(1, Math.round(performance.now() - started)),
    title,
    authors: authors || 'Unknown author',
    year,
    publisher: '',
    citationKey: guessCitationKey(authors || file.name, year),
    flaggedField: yearFromMetadata ? 'year' : null,
    flagNote: yearFromMetadata
      ? 'Please verify the year against the published edition.'
      : null,
  }
  await task.destroy()
  return draft
}
