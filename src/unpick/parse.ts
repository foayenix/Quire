/**
 * A local, deterministic first pass over ordered PDF lines. Markers refer to
 * bibliography entries, never to verified evidence. Leave ambiguous keys out.
 */
export interface ParsedReference {
  key: string
  raw: string
  title: string
  authors: string
  year: string
  doi?: string
}

export interface ParsedCitation {
  marker: string
  /** Half-open UTF-16 offsets in the original ParsedSentence.text. */
  start: number
  end: number
  keys: string[]
  /** True when at least one target in this marker still needs review. */
  unresolved?: boolean
}

export interface ParsedSentence {
  text: string
  citations: ParsedCitation[]
}

export interface ParsedBlock {
  section: string
  page: number
  sentences: ParsedSentence[]
}

export interface ParsedPaper {
  blocks: ParsedBlock[]
  references: ParsedReference[]
  warnings: string[]
}

interface Line {
  page: number
  text: string
}

const bibHeading =
  /^(?:(?:[\d.]+|[IVX]+\.?)\s+)?(?:references?(?: and notes| cited| and further reading)?|notes and references|bibliography|works cited|literature cited|list of references)\s*[:.]?$/i
const afterBib =
  /^(?:appendi(?:x|ces)(?:\s+[A-Z0-9][.:]?(?:\s+.{1,80})?)?|supplementary (?:materials?|information)|author contributions|acknowledg[e]?ments?|conflict of interest|publisher['’]s note|funding|about the authors?)\s*[:.]?$/i
const commonHeading =
  /^(?:abstract|summary|introduction|background|related work|literature review|objectives?|methods?|methodology|materials? (?:and|&) methods?|research design|data|results?(?: and discussion)?|findings|discussion|limitations?|conclusions?(?: and future work)?|keywords?|future work|data availability|ethics statement|declarations)\s*:?$/i
const yearPattern = /\b(?:1[6-9]|20)\d{2}[a-z]?\b/
const labelPattern =
  /^(?:\[\s*(\d{1,4})\s*\]|\(\s*(\d{1,4})\s*\)|(\d{1,3})[.)](?=\s|\p{Lu}|$)|(\d{1,3})(?=\s+\p{Lu}))/u
const surnameFirst = /^(?:[\p{L}’'-]+\s+){0,3}\p{Lu}[\p{L}’'-]+,\s*(?:\p{Lu}[.\s,]|\p{Lu}\p{L}+\s+\(?\d{4})/u
const appendix = /^[A-Z](?:\.\d+)?\s+\p{Lu}{3}[\p{Lu}\d &'’-]*$/u

function cleanPages(pages: string[]) {
  return pages.flatMap((page, i) =>
    page
      .normalize('NFKC')
      .replace(/[\u00ad\u200b\ufeff]/g, '')
      .split(/\r\n?|\n/)
      .map((line) => ({
        page: i + 1,
        text: line.replace(/\s+/g, ' ').trim(),
      })),
  )
}

function combine(text: string, line: string) {
  if (!text) return line
  if (/[\p{Ll}]-$/u.test(text) && /^\p{Ll}/u.test(line)) return text.slice(0, -1) + line
  return text + ' ' + line
}

function isHeading(text: string) {
  if (!text || text.length > 100) return false
  if (commonHeading.test(text) || afterBib.test(text)) return true
  if (!/\p{L}{3}/u.test(text) || /[.!?;,]$|\[\d|\.{2,}|\s\d+\.\d+|\s\d{4}\b/.test(text)) return false
  // Plain numbers also occur at the start of table rows. Require stronger
  // evidence than a following proper noun before removing one from prose.
  const bare = /^\d{1,2} (.+)$/.exec(text)
  if (bare && !commonHeading.test(bare[1]) && !/^\p{Lu}[\p{Lu}\d &'’:-]+$/u.test(bare[1])) return false
  if (/^(?:\d{1,2}(?:\.\d{1,2})*\.?|[IVX]+\.|[A-Z]\.\d+)\s+\p{Lu}/u.test(text))
    return text.split(' ').length <= 12 && !/\p{Ll}[.?!]\s|\b(?:We|For all|The first)\b/u.test(text)
  return (
    /^\p{Lu}[\p{Lu}\d '’&:/-]+$/u.test(text) &&
    /\p{Lu}{5}/u.test(text) &&
    !text.endsWith(':') &&
    text.length <= 70
  )
}

// Prefer a real heading. A sequence of numbered entries at the end can
// recover an omitted heading without treating a lone “[1]” as a bibliography.
function separateBibliography(lines: Line[], warnings: string[]) {
  let start = lines.findIndex((l) => bibHeading.test(l.text))
  let first = start + 1
  if (start === -1) {
    const candidate = lines.findIndex((l, i) => i > lines.length * 0.35 && /^\[1\]\s*\p{Lu}/u.test(l.text))
    if (
      candidate < 0 ||
      !lines.slice(candidate + 1, candidate + 14).some((l) => /^\[2\]\s*\p{Lu}/u.test(l.text))
    )
      return { body: lines, bibliography: [] }
    start = first = candidate
    warnings.push('Bibliography start inferred from numbered entries. Check its position.')
  }
  let end = first
  while (
    end < lines.length &&
    !afterBib.test(lines[end].text) &&
    !appendix.test(lines[end].text) &&
    !/^(?:conflict of interest:|copyright ©|publisher['’]s note:)/i.test(lines[end].text)
  )
    end++
  const bibliography = lines.slice(first, end).filter((l) => !bibHeading.test(l.text))
  return { body: lines.slice(0, start).concat(lines.slice(end)), bibliography }
}

function metadata(raw: string, key: string, entry: string): ParsedReference {
  const doi = entry
    .replace(/(10\.\d{4,9}\/\S*[./])\s+(?=\d)/i, '$1')
    .match(/\b10\.\d{4,9}\/[-._;()/:a-z0-9<>]+/i)?.[0]
    .replace(/[.,;]+$/, '')
  const clean = entry.replace(/(?:https?:\/\/(?:dx\.)?doi\.org\/|doi\s*:\s*)?10\.\d{4,9}\/\S+/gi, '').trim()
  const date = /\[n\.d\.\]|\b(?:1[6-9]|20)\d{2}[a-z]?\b/.exec(clean)
  const year = date?.[0] === '[n.d.]' ? 'n.d.' : (date?.[0] ?? '')
  let authors = ''
  let rest = clean
  const quote = /[“"](.{5,700}?)[”"](?=[,.\s]|$)/.exec(clean)
  // IEEE uses a quoted title; APA, Elsevier and ACM put a year
  // immediately after the authors. In Vancouver the title comes first.
  if (quote && quote.index > 0) {
    authors = clean.slice(0, quote.index).replace(/\s*\(\d{4}[a-z]?\)\.\s*$/, '')
    rest = quote[1]
  } else {
    const authorBreak = /(?:\p{L}{2,60}|et al)\.(?=\s+(?:\p{Lu}|\d))/u.exec(clean)
    const end = authorBreak && authorBreak.index + authorBreak[0].length
    if (date && (!end || date.index <= end + 2) && date.index > 0 && date.index < 800) {
      authors = clean.slice(0, date.index)
      rest = clean.slice(date.index + date[0].length)
    } else {
      const singleInitial = /^\p{Lu}[\p{L}’'-]+,? \p{Lu}\.(?= \p{Lu}\p{Ll}+\s)/u.exec(clean)
      const boundary = singleInitial?.[0].length ?? end
      if (boundary) {
        authors = clean.slice(0, boundary)
        rest = clean.slice(boundary)
      }
    }
    rest = rest.replace(/^[),.:;\s]+/, '').split(/(?<!\bvs)\.\s+(?=\p{Lu}|\d|\(\d{4}\)|https?:)/u, 1)[0]
  }
  authors = authors
    .trim()
    .replace(/[,(;\s]+$/, '')
    .replace(/(\p{Ll})\.$/u, '$1')
  const title = rest.trim().replace(/[.,;]+$/, '') || clean || entry
  return { key, raw, authors, title, year, ...(doi && { doi }) }
}

function splitReferences(lines: Line[], warnings: string[]) {
  const refs: ParsedReference[] = []
  const first = lines.find((l) => l.text)?.text ?? ''
  const style = labelPattern.exec(first)?.findIndex((group, i) => i > 0 && !!group)
  let entry = '',
    raw = '',
    key = '',
    hasYear = false,
    blank = false
  const used = new Set<string>()
  const duplicates = new Set<string>()
  function finish() {
    if (!entry) return
    if (key && used.has(key)) {
      duplicates.add(key)
      key = ''
    }
    if (!key) key = 'r' + (refs.length + 1)
    used.add(key)
    refs.push(metadata(raw, key, entry))
    entry = raw = key = ''
    hasYear = false
  }
  for (const line of lines) {
    // Copy-editing proofs can prefix a line with a margin query number.
    const text = line.text.replace(/^Q\d+\s+(?=\p{Lu}[\p{L}'’-]+,\s*\p{Lu}\.)/u, '')
    if (!text) {
      blank = true
      continue
    }
    const label = style && style > 0 ? labelPattern.exec(text) : null
    if (style && label?.[style]) {
      finish()
      key = String(Number(label[style]))
      raw = text
      entry = text.slice(label[0].length).trim()
    } else {
      // Do not split an author list that wraps onto another line.
      const author = surnameFirst.test(text) || /^\p{Lu}[\p{L}'’-]+\s+\p{Lu}{1,3}[.,\s]/u.test(text)
      const namedDate = /^\p{Lu}[\p{L}\s'’.-]{1,65},?\s+\(?\d{4}[a-z]?[.)]/u.test(text)
      if (
        !style &&
        hasYear &&
        (author || namedDate || (blank && /^\p{Lu}/u.test(text) && /\(\d{4}\)/.test(text)))
      )
        finish()
      raw = combine(raw, line.text)
      entry = combine(entry, text)
    }
    if (yearPattern.test(text)) hasYear = true
    blank = false
  }
  finish()
  if (duplicates.size) {
    // Neither of two entries with the same printed label is a safe match.
    refs.forEach((ref, i) => {
      if (duplicates.has(ref.key)) ref.key = 'r' + (i + 1)
    })
    warnings.push('Duplicate reference numbers found. Review their links manually.')
  }
  return refs
}

function canonical(text: string) {
  return text
    .normalize('NFD')
    .replace(/\p{M}|[^\p{L}\d]/gu, '')
    .toLowerCase()
}

function authorIndex(refs: ParsedReference[]) {
  const index = new Map<string, ParsedReference[]>()
  for (const ref of refs) {
    if (!ref.authors || !ref.year) continue
    const name = ref.authors.split(/,|\s+(?:and\b|&|et al\b)/i, 1)[0]
    const parts = name.replace(/\.$/, '').trim().split(/\s+/)
    const surname = /^(?:\p{Lu}\.?){1,3}$/u.test(parts.at(-1)!) && parts.length > 1 ? parts[0] : parts.at(-1)!
    for (const alias of new Set([canonical(surname), canonical(name)])) {
      const token = alias + ref.year
      const list = index.get(token) ?? []
      list.push(ref)
      index.set(token, list)
    }
  }
  return index
}

function numericKeys(inside: string, numbered: Set<string>) {
  const wanted = new Set<string>()
  for (const piece of inside.split(/[,;]/)) {
    const range = piece.split(/[-–—−]/)
    if (range.length > 2) return null
    const [low, high = low] = range.map(Number)
    // A giant or descending interval is not a trustworthy citation.
    if (!low || high < low || high - low > 100 || high > 9999) return null
    for (let n = low; n <= high; n++) wanted.add(String(n))
  }
  const keys = Array.from(wanted).filter((k) => numbered.has(k))
  return { keys, missing: wanted.size - keys.length }
}

const authorSuffix =
  /((?:(?:de|da|del|van|von|Van|De) )?\p{Lu}[\p{L}'’-]+)(?: et al\.?| (?:and|&) ((?:(?:de|da|del|van|von|Van|De) )?\p{Lu}[\p{L}'’-]+))?\s*,?\s*$/u
function namedKeys(inside: string, before: string, index: ReturnType<typeof authorIndex>) {
  const keys = new Set<string>()
  let missing = 0
  for (const group of inside.split(/;|(?<=\d),\s*(?=\p{Lu})/u)) {
    const date = yearPattern.exec(group)
    if (!date) continue
    const lead = group.slice(0, date.index).trim()
    if (/\d\s+\p{Lu}\p{Ll}{2,8}$/u.test(lead)) continue
    const names = authorSuffix.exec((lead || before).replace(/-\s+/g, '-'))
    if (!names) continue
    const [, author, second] = names
    const years = group
      .slice(date.index)
      .match(/^(?:1[6-9]|20)\d{2}[a-z]?(?:\s*,\s*(?:(?:1[6-9]|20)\d{2}[a-z]?|[a-z](?=[,\s]|$)))*/)?.[0]
    if (!years) continue
    for (let year of years.split(/\s*,\s*/)) {
      if (year.length === 1) year = date[0].slice(0, 4) + year
      const candidates = index.get(canonical(author) + year) ?? []
      const matches = second
        ? candidates.filter((ref) => canonical(ref.authors).includes(canonical(second)))
        : candidates
      if (matches.length === 1) keys.add(matches[0].key)
      else missing++
    }
  }
  return { keys: Array.from(keys), missing }
}

function citationReader(refs: ParsedReference[], body: Line[]) {
  const numbered = new Set(refs.filter((ref) => /^\d+$/.test(ref.key)).map((ref) => ref.key))
  const names = authorIndex(refs)
  const round = numbered.size > 0 && !body.some((l) => /\[\s*\d+[\s,;\]–-]/.test(l.text))
  let unresolved = 0
  function read(text: string): ParsedSentence {
    const citations: ParsedCitation[] = []
    for (const match of text.matchAll(/\[([^\[\]]{1,500})\]|\(([^()\[\]]{1,500})\)/g)) {
      const marker = match[0]
      const inside = (match[1] ?? match[2]).trim()
      const start = match.index!
      const before = text.slice(Math.max(0, start - 100), start).trimEnd()
      let result
      if (/^\d{1,4}(?:\s*[,;–—−-]\s*\d{1,4})*$/.test(inside) && !yearPattern.test(inside)) {
        if (/(?:[=∈]|['’”"]\s*:|\b(?:ages?|aged|interval|range|CI))$/i.test(before)) continue
        if (
          match[2] &&
          (!round ||
            !before ||
            /(?:\b(?:fig(?:ure)?|eq(?:uation)?|table|section|model|step|appendix)s?\.?|[+*<>])$/i.test(
              before,
            ))
        )
          continue
        result = numericKeys(inside, numbered)
        if (match[2] && !result?.keys.length) continue
      } else if (yearPattern.test(inside)) {
        result = namedKeys(inside, before, names)
      }
      if (!result || (!result.keys.length && !result.missing)) continue
      unresolved += result.missing
      citations.push({
        marker,
        start,
        end: start + marker.length,
        keys: result.keys,
        ...(result.missing && { unresolved: true }),
      })
    }
    return { text, citations }
  }
  return { read, missing: () => unresolved }
}

function splitSentences(text: string) {
  const parts: string[] = []
  let at = 0
  for (const match of text.matchAll(/[.!?][”’"')\]]*\s+(?=[\p{Lu}\d“"])/gu)) {
    const end = match.index! + match[0].length
    const tail = text.slice(Math.max(at, end - 20), end).trimEnd()
    if (/(?:\b(?:e\.g|i\.e|et al|Dr|Mr|Prof|Fig|Figs|Eq|Sec|Ref|Refs|No|vs)|\b[A-Z])\.$/i.test(tail)) continue
    parts.push(text.slice(at, end))
    at = end
  }
  if (at < text.length) parts.push(text.slice(at))
  return parts
}

function readBlocks(lines: Line[], read: (text: string) => ParsedSentence) {
  const blocks: ParsedBlock[] = []
  let section = 'Opening',
    page = 1,
    paragraph = ''
  function flush() {
    if (!paragraph) return
    let sentences: ParsedSentence[] = []
    let size = 0
    function push() {
      sentences[sentences.length - 1].text = sentences[sentences.length - 1].text.trimEnd()
      blocks.push({ section, page, sentences })
      sentences = []
      size = 0
    }
    for (const text of splitSentences(paragraph)) {
      if (size && (size + text.length > 750 || sentences.length >= 5)) push()
      sentences.push(read(text))
      size += text.length
    }
    if (sentences.length) push()
    paragraph = ''
  }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (line.page !== page) {
      flush()
      page = line.page
    }
    if (!line.text || /^(?:page )?\d{1,3}(?: of \d+)?$/i.test(line.text)) {
      flush()
    } else if (isHeading(line.text)) {
      flush()
      section = line.text
      const next = lines[i + 1]
      if (
        next &&
        next.page === page &&
        /^(?:\d|[A-Z] )/.test(section) &&
        (/^[A-Z][A-Z '-]{2,40}$/.test(next.text) ||
          (section.length > 30 && /^(?:\p{Lu}\p{Ll}+\s?){1,3}$/u.test(next.text)) ||
          (/\b(?:for|with|the|in|of|and|as a)$/i.test(section) &&
            /^\p{Lu}[\p{L} '-]{1,40}$/u.test(next.text)))
      ) {
        section += ' ' + next.text
        i++
      }
    } else {
      const intro = /^(abstract|summary|keywords?)\s*[:.—–-]\s*(.+)/i.exec(line.text)
      if (intro) {
        flush()
        section = intro[1]
        paragraph = intro[2]
      } else {
        if (paragraph.length > 1800) flush()
        paragraph = combine(paragraph, line.text)
      }
    }
  }
  flush()
  return blocks
}

export function parsePaper(pages: string[]): ParsedPaper {
  const warnings: string[] = []
  const empty = pages.filter((page) => !page.trim()).length
  if (empty) warnings.push(`${empty} page(s) had no readable text. Scanned pages may need OCR.`)
  const { body, bibliography } = separateBibliography(cleanPages(pages), warnings)
  const references = splitReferences(bibliography, warnings)
  if (!references.length) warnings.push('No reference list detected. Add or check sources manually.')
  const reader = citationReader(references, body)
  const blocks = readBlocks(body, reader.read)
  if (reader.missing())
    warnings.push(`${reader.missing()} citation target(s) missing or ambiguous. Check the original paper.`)
  return { blocks, references, warnings }
}
