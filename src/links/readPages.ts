import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import '../pdf/parsePdf'
import { lines, passages, type TextPiece } from './passages'

export async function readPages(blob: Blob) {
  const task = getDocument({ data: await blob.arrayBuffer() })
  try {
    const doc = await task.promise
    const pages = []
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i)
      const { items } = await page.getTextContent()
      pages.push(lines(items.filter((item) => 'str' in item) as TextPiece[]))
      page.cleanup()
    }
    return passages(pages)
  } catch (e) {
    const unreadable = Error('This PDF could not be read.', { cause: e })
    unreadable.name = 'UnreadablePdf'
    throw unreadable
  } finally {
    await task.destroy()
  }
}
