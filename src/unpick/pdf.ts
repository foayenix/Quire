import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'

type Run = { text: string; x: number; end: number; y: number; size: number }
type Line = Run & { edge?: string; before: boolean }

function join(row: Run[]): Run {
  const first = row[0]
  let text = '',
    end = first.x,
    size = 0
  for (const item of row) {
    const space = item.x - end > item.size * 0.12
    text += (space ? ' ' : '') + item.text
    end = Math.max(end, item.end)
    size = Math.max(size, item.size)
  }
  return { text: text.trim().replace(/\s+/g, ' '), x: first.x, y: first.y, end, size }
}

// Group fragments on a common baseline, without assuming content-stream order.
// Some proofs have independent columns of sequential line numbers in the margins.
function baselines(items: Run[], width: number) {
  const margin = (r: Run) => /^\d{1,4}$/.test(r.text) && (r.end < width * 0.065 || r.x > width * 0.935)
  const numbered = items.filter(margin).length >= 10
  const rows: Run[][] = []
  items.sort((a, b) => a.y - b.y || a.x - b.x)
  for (const part of items) {
    if (numbered && margin(part)) continue
    const row = rows.at(-1)
    if (row && part.y - row[0].y < 0.48 * Math.max(part.size, row[0].size)) row.push(part)
    else rows.push([part])
  }
  for (const row of rows) row.sort((a, b) => a.x - b.x)
  return rows
}

// Look for a recurring vertical gutter, allowing offset columns, title rows,
// wide captions and columns whose lines are not aligned with one another.
function gutter(rows: Run[][], width: number, firstPage: boolean) {
  let best = 0,
    split = 0
  // A narrow publishing sidebar often sits left of a first-page abstract.
  for (let i = firstPage ? -25 : -12; i <= 12; i++) {
    const x = width * (0.5 + i / 100)
    let left = 0,
      right = 0,
      crossed = 0
    for (const row of rows) {
      let a = false,
        b = false,
        c = false
      for (const run of row) {
        if (run.x < x + 2 && run.end > x - 2) c = true
        if (run.end <= x && run.end > x - width * 0.085) a = true
        if (run.x >= x && run.x < x + width * 0.085) b = true
      }
      if (c) crossed++
      else {
        if (a) left++
        if (b) right++
      }
    }
    const score = Math.min(left, right) - crossed * 0.6 - Math.abs(i) * 0.09
    if (score > best && score >= Math.max(3, rows.length * 0.08)) {
      split = x
      best = score
    }
  }
  return split
}

function readingOrder(runs: Run[], width: number, height: number, firstPage: boolean): Line[] {
  const rows = baselines(runs, width)
  const pageGutter = gutter(rows, width, firstPage)
  const output: Line[] = []
  let left: Run[] = [],
    right: Run[] = [],
    wide: Run[] = []
  const append = (lines: Run[]) => {
    for (const [i, line] of lines.entries()) {
      const last = lines[i - 1]
      const edge =
        line.y < height * 0.1 || line.y > height * 0.9
          ? line.text.replace(/^\d+\s+|\s+\d+$/g, '').replace(/\d+/g, '#')
          : undefined
      const before =
        !last ||
        line.y - last.y > line.size * 1.65 ||
        (line.x - last.x > line.size * 0.8 && /[.!?]$/.test(last.text) && /^\p{Lu}/u.test(line.text))
      output.push({ ...line, edge, before })
    }
  }
  const flush = () => {
    append(left)
    append(right)
    left = []
    right = []
  }
  // Wide figures and tables above or below paired columns can dominate the
  // page-wide measurement. Estimate each text band separately when possible.
  const bands: Run[][][] = []
  for (const row of rows) {
    const band = bands.at(-1)
    const prev = band?.at(-1)?.[0]
    if (band && prev && row[0].y - prev.y < Math.max(row[0].size, prev.size) * 2.65) band.push(row)
    else bands.push([row])
  }
  for (const band of bands) {
    const split = band.length >= 6 ? gutter(band, width, firstPage) : pageGutter
    for (const row of band) {
      if (!split) {
        left.push(join(row))
        continue
      }
      if (row.some((run) => run.x < split && run.end > split)) {
        flush()
        wide.push(join(row))
        continue
      }
      if (wide.length) {
        append(wide)
        wide = []
      }
      const a = row.filter((r) => r.x < split)
      const b = row.slice(a.length)
      if (a.length) {
        const line = join(a)
        // A bibliography sometimes starts as a separate two-column band.
        const prior = Math.max(left.at(-1)?.y ?? 0, right.at(-1)?.y ?? 0)
        if (/^(references|bibliography)$/i.test(line.text) && line.y - prior > 2 * line.size) flush()
        left.push(line)
      }
      if (b.length) right.push(join(b))
    }
    flush()
    append(wide)
    wide = []
  }
  return output
}

/** Read a text-layer PDF locally. Keep blank pages so page anchors stay valid. */
export async function readPages(
  file: Blob,
  progress?: (page: number, total: number) => void,
): Promise<string[]> {
  // Use the worker already configured by the Reader. Bound memory for large
  // documents before retaining the text for review or producing a project.
  if (file.size > 100 * 1024 * 1024) throw Error('Choose a PDF up to 100 MB or split it into smaller files.')
  const task = pdfjs.getDocument({ data: await file.arrayBuffer() })
  try {
    const doc = await task.promise
    if (doc.numPages > 500) throw Error('Split this PDF into files of 500 pages or fewer.')
    let chars = 0
    const pages: Line[][] = []
    const repeats = new Map<string, number>()
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p)
      const view = page.getViewport({ scale: 1 })
      const content = await page.getTextContent()
      const runs: Run[] = []
      for (const item of content.items) {
        if (!('str' in item)) continue
        const text = item.str
          .normalize('NFKC')
          .replace(/[\u00ad\u200b\ufeff]/gu, '')
          .trim()
        if (!text) continue
        const [x, y] = view.convertToViewportPoint(item.transform[4], item.transform[5])
        chars += text.length
        if (chars > 3_000_000 || runs.length >= 50_000) {
          throw Error('This PDF contains too much text to process safely. Try a shorter section.')
        }
        runs.push({ text, x, y, end: x + item.width, size: item.height || 9 })
      }
      const ordered = readingOrder(runs, view.width, view.height, p === 1)
      pages.push(ordered)
      for (const key of new Set(ordered.map((l) => l.edge))) {
        if (key) repeats.set(key, (repeats.get(key) ?? 0) + 1)
      }
      page.cleanup()
      progress?.(p, doc.numPages)
    }
    return pages.map((lines) => {
      const out: string[] = []
      for (const { edge, text, before } of lines) {
        if (
          edge &&
          (edge === '#' || (repeats.get(edge) ?? 0) >= Math.max(2, Math.min(6, pages.length * 0.25)))
        )
          continue
        if (before && out.length) out.push('')
        out.push(text)
      }
      return out.join('\n')
    })
  } finally {
    await task.destroy()
  }
}
