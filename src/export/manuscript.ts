import { plugins, type CSL } from '@citation-js/core'
import '@citation-js/plugin-csl'
import chicago from './styles/chicago.csl?raw'
import mla from './styles/modern-language-association.csl?raw'
import { citedSources, spineBlocks, footnoteNumbers } from '../model/derive'
import type { AppState } from '../store'
import type { Source } from '../model/types'
import { exportLines } from '../unpick/anchors'
import { bibliographyHeading } from './cite'

const csl = plugins.config.get('@csl')
csl.styles.add('mla', mla)
csl.styles.add('chicago', chicago)
function item(s: Source) {
  const authors = s.authors.split(/\s+&\s+|\s+and\s+|;\s*/).map((name) => {
    if (name.includes(',')) {
      const [family, given] = name.split(',')
      return { family: family.trim(), given: given?.trim() }
    }
    const names = name.trim().split(/\s+/)
    return { family: names.pop(), given: names.join(' ') }
  })
  return {
    type: s.journal ? 'article-journal' : 'book',
    title: s.title,
    author: authors,
    issued: /^\d{4}$/.test(s.year) ? { 'date-parts': [[+s.year]] } : undefined,
    'container-title': s.journal,
    publisher: s.publisher,
    DOI: s.doi,
    ...s.csl,
    id: s.id,
  }
}
type Run = { text: string; number?: number; note?: string }
export function compose(s: AppState) {
  const style = s.thesis.citationStyle,
    notes = style === 'chicago'
  const sources = citedSources(s).map(item),
    numbers = footnoteNumbers(s)
  const blocks = spineBlocks(s).filter((b) => !b.reserved && b.sentences.some((t) => t.text.trim()))
  if (!blocks.length) throw Error('No bound text')
  const groups = blocks.map((b, i) => ({
    kicker: b.page && blocks[i - 1]?.kicker === b.kicker ? '' : b.kicker,
    lines: b.sentences.flatMap((t) => {
      const refs = s.stitches
        .filter((x) => x.blockId === b.id && x.sentenceId === t.id)
        .sort((a, b) => numbers.get(a.id)! - numbers.get(b.id)!)
      return exportLines(t, refs)
    }),
  }))
  const citations = groups
    .flatMap((g) => g.lines.filter((l) => l.refs.length))
    .map((l, i) => ({
      citationID: 'ref' + i,
      properties: { noteIndex: notes ? i + 1 : 0 },
      citationItems: l.refs.map((st) => {
        const h = s.highlights.find((x) => x.id === st.highlightId)
        return { id: st.sourceId, ...(h ? { label: 'page', locator: String(h.page) } : {}) }
      }),
    }))
  const processor = csl.engine(sources as CSL[], style, 'en-US', 'text')
  const formatted: Array<[string, number, string]> = citations.length
    ? processor.rebuildProcessorState(citations, 'text', [])
    : []
  const entries: string[] = citations.length ? processor.makeBibliography()[1] : []
  let i = 0
  const sections = groups.map((g) => ({
    kicker: g.kicker,
    runs: g.lines
      .map<Run>((l) => {
        if (!l.refs.length) return { text: l.text }
        const cite = formatted[i++][2].trim()
        if (!cite) throw Error('Cannot render reference')
        if (notes) return { text: l.text.trimEnd(), number: i, note: cite }
        return { text: l.text.replace(/([.?!,;:]?\s*)$/, (_, tail) => ' ' + cite + tail) }
      })
      .map((r, j) => ({ ...r, after: r.note ? g.lines[j].text.slice(r.text.length) : '' })),
  }))
  return {
    title: s.thesis.title || 'Untitled thesis',
    sections,
    heading: bibliographyHeading(style),
    entries: entries.map((x) => x.trim()),
  }
}
