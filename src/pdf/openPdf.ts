import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs'
import PdfWorker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'

GlobalWorkerOptions.workerSrc = PdfWorker

/**
 * Open a PDF with everything PDF.js needs beside it. Without its image decoders, scanned pages are blank, and
 * without its character tables, text in many Chinese, Japanese and Korean files is missing.
 */
export function openPdf(data: ArrayBuffer) {
  const from = (folder: string) => new URL(__PDF_FILES__ + folder + '/', location.origin + '/').href
  return getDocument({
    data,
    wasmUrl: from('wasm'),
    cMapUrl: from('cmaps'),
    standardFontDataUrl: from('standard_fonts'),
  })
}
