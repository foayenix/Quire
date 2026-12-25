import { openPdf } from '../pdf/openPdf'
import { lines, passages, type TextPiece } from './passages'

export async function readPages(blob: Blob) {
  const task = openPdf(await blob.arrayBuffer())
  try {
    const doc = await task.promise
    const pages = []
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i)
      const { items } = await page.getTextContent()
      pages.push(lines(items.filter((item) => 'str' in item) as TextPiece[]))
      page.cleanup()
    }
    // A scanned book often has a page or two of real text at the front, so count rather than look for none.
    const scanned = pages.filter((page) => !page.length).length > pages.length / 2
    return { passages: passages(pages), scanned }
  } catch (e) {
    const unreadable = Error('This PDF could not be read.', { cause: e })
    unreadable.name = 'UnreadablePdf'
    throw unreadable
  } finally {
    await task.destroy()
  }
}
