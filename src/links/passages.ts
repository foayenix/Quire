/** Turn the text items PDF.js reports into readable passages, a few sentences long, one page at a time. */

export interface TextPiece {
  str: string
  height: number
  hasEOL: boolean
}
interface Line {
  text: string
  height: number
}
export interface PaperPassage {
  page: number
  text: string
}

export function lines(items: TextPiece[]): Line[] {
  const out: Line[] = []
  let text = '',
    height = 0
  for (const item of items) {
    text += item.str
    if (item.str.trim()) height = Math.max(height, item.height)
    if (item.hasEOL) {
      if (text.trim()) out.push({ text: text.trim(), height })
      text = ''
      height = 0
    }
  }
  if (text.trim()) out.push({ text: text.trim(), height })
  return out
}

/** Reference lists and indexes match every topic in the paper and support none of it. */
function listing(text: string) {
  const count = (pattern: RegExp) => text.match(pattern)?.length ?? 0
  const years = count(/\b(19|20)\d{2}[a-z]?\b/g)
  // "Roberts, D. A." and "Bosch U, Hock W"
  const names = count(/\b\p{Lu}\.(?=[\s,;:\p{Lu}-])/gu) + count(/\p{Ll} \p{Lu}{1,3}[,.:](?=\s)/gu)
  const locators = count(/\bdoi\b|https?:|arxiv|\bpp\.|\bpages \d|\bvol\.|\d\(\d+\):|\d{4};\s?\d/gi)
  return (
    (names >= 3 && years >= 1) ||
    locators >= 2 ||
    (locators >= 1 && years >= 2) ||
    count(/\S@\S+\.\w/g) >= 2 ||
    count(/, \d+(?:–\d+)?(?=[,;\s])/g) >= 6
  )
}
/** Equations, tables and contents pages are mostly not words. */
function prose(text: string) {
  const solid = text.replace(/\s/g, '')
  const letters = solid.match(/\p{L}/gu)?.length ?? 0
  const words = text.match(/\p{L}{2,}/gu)?.length ?? 0
  return words >= 10 && letters / solid.length > 0.75
}

const plain = (text: string) => text.replace(/\d+/g, '').replace(/\s+/g, ' ').trim()
const sentences = new Intl.Segmenter('en', { granularity: 'sentence' })

export function passages(pages: Line[][]): PaperPassage[] {
  // Running heads repeat from page to page.
  const seen = new Map<string, number>()
  for (const page of pages) for (const key of new Set(page.map((l) => plain(l.text)))) seen.set(key, (seen.get(key) ?? 0) + 1)
  // Most of a paper is set in its body size. Anything clearly larger is a heading.
  const sizes = new Map<number, number>()
  for (const line of pages.flat()) {
    const size = Math.round(line.height * 2) / 2
    sizes.set(size, (sizes.get(size) ?? 0) + line.text.length)
  }
  const body = [...sizes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0

  const out: PaperPassage[] = []
  pages.forEach((page, i) => {
    const kept: PaperPassage[] = []
    let listed = 0
    let text = ''
    const flush = () => {
      let passage = ''
      const keep = () => {
        const clean = passage.normalize('NFKC').replace(/\s+/g, ' ').trim()
        if (listing(clean)) listed++
        else if (prose(clean)) kept.push({ page: i + 1, text: clean })
        passage = ''
      }
      for (const { segment } of sentences.segment(text)) {
        if (passage && passage.length + segment.length > 700) keep()
        passage += segment
        if (passage.length >= 300) keep()
      }
      keep()
      text = ''
    }
    for (const line of page) {
      const key = plain(line.text)
      if (!key || (line.text.length < 120 && seen.get(key)! >= 4)) continue
      if (body && line.height > body * 1.12 && line.text.length < 160) {
        flush()
        continue
      }
      if (/\p{Ll}-$/u.test(text) && /^\p{Ll}/u.test(line.text)) text = text.slice(0, -1) + line.text
      else text += (text ? ' ' : '') + line.text
    }
    flush()
    // What survives on a page of references is a fragment of one.
    if (listed <= kept.length) out.push(...kept)
  })
  return out
}

/** Letters and digits only, so line breaks and hyphens cannot hide a match. */
export const squash = (text: string) => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
