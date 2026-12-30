import type { Highlight, Sentence, Source, Stitch } from '../model/types'

export type Passage = Pick<Highlight, 'page' | 'text'>

export function validCheck(st: Stitch, sentence?: Sentence, highlight?: Highlight): boolean {
  const c = st.check
  return !!(
    c &&
    sentence &&
    highlight &&
    sentence.id === st.sentenceId &&
    c.text === sentence.text &&
    c.text.trim() &&
    highlight.id === st.highlightId &&
    highlight.sourceId === st.sourceId &&
    Number.isInteger(highlight.page) &&
    highlight.page > 0 &&
    highlight.text === c.passage &&
    c.passage.trim() &&
    st.type === (c.verdict === 'insufficient' ? 'cites' : c.verdict)
  )
}

function normal(text: string) {
  return text
    .normalize('NFKD')
    .toLowerCase()
    .replace(/\p{M}/gu, '')
    .replace(/-\s*\n\s*/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

const common = new Set(
  'and the for with were was are have has this that those their they its these from into also not but can been than between may some such more other using used study studies results paper reported our'.split(
    ' ',
  ),
)

function terms(text: string) {
  return new Set((normal(text).match(/[\p{L}\d]+/gu) ?? []).filter((w) => w.length > 2 && !common.has(w)))
}

// This is only an identity hint. Even a matching DOI on the first page can be a citation.
export function identityHint(source: Source, firstPage: string) {
  const words = terms(source.title)
  const page = terms(firstPage)
  if (source.doi) {
    const doi = source.doi
      .replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
      .trim()
      .toLowerCase()
    if (doi && firstPage.toLowerCase().includes(doi)) return 'The first page contains the cited DOI.'
  }
  if (words.size >= 3 && [...words].filter((w) => page.has(w)).length / words.size >= 0.7)
    return 'The first page contains most of the title words.'
  return 'No clear title or DOI match on page 1. Check that this is the right paper.'
}

// Slice the text returned by the PDF reader, preserving exactly what the user reviews.
// Never join evidence from different pages or manufacture a paraphrase.
export function passages(pages: string[]): Passage[] {
  const result: Passage[] = []
  const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' })
  for (const [i, page] of pages.entries()) {
    for (const paragraph of page.split(/\n\s*\n/)) {
      // A hard line wrap would otherwise count as a sentence break. Keep offsets intact.
      for (const { segment, index } of segmenter.segment(paragraph.replace(/[\r\n]/g, ' '))) {
        let text = paragraph.slice(index, index + segment.length).trim()
        while (text.length > 760) {
          const space = text.lastIndexOf(' ', 760)
          const at = space > 380 ? space : 760
          result.push({ page: i + 1, text: text.slice(0, at) })
          text = text.slice(at).trimStart()
        }
        if (text) result.push({ page: i + 1, text })
      }
    }
  }
  return result
}

// Rank by shared wording only. Limit the contribution of generic high-frequency terms.
export function closest(items: Passage[], claim: string) {
  const words = terms(claim.replace(/\[[\d,;– -]+\]/g, ''))
  // PDF text often fuses a footnote number to its preceding acronym.
  const acronyms = new Set((claim.match(/\b[A-Z]{3,}(?=\d{0,2}\b)/g) ?? []).map(normal))
  for (const w of acronyms) words.add(w)
  const counts = new Map<string, number>()
  const hits = []
  for (const item of items) {
    const shared = [...terms(item.text)].filter((t) => words.has(t))
    if (!shared.length) continue
    for (const w of shared) counts.set(w, (counts.get(w) ?? 0) + 1)
    hits.push({ item, shared })
  }
  return hits
    .map(({ item, shared }) => ({
      item,
      score:
        shared.reduce(
          (sum, w) => sum + (acronyms.has(w) ? 2 : 1) * Math.log((1 + items.length) / counts.get(w)!),
          0,
        ) /
        (1 + item.text.length / 900),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 12)
    .map(({ item }) => item)
}

export function findPassages(items: Passage[], query: string, page?: number) {
  const phrase = normal(query)
  return items.filter(
    (p) => (page === undefined || p.page === page) && (!phrase || normal(p.text).includes(phrase)),
  )
}
