import type { Source } from '../model/types'

/**
 * OpenAlex is an open index of research. A search goes there straight from this device, holds only the words the
 * writer was shown, and works without an account: their allowance is about 100 searches a day for each network.
 * Searching by meaning found the known paper in its first five results for 18 of 36 scientific claims, and by
 * keyword for 7, so meaning is the only search used.
 */

const API = 'https://api.openalex.org/works'
/** The longest search OpenAlex takes */
export const LONGEST = 1500
const FIELDS =
  'id,doi,title,authorships,publication_year,primary_location,best_oa_location,biblio,type,is_retracted,cited_by_count,abstract_inverted_index'

const KEY = 'tokasi-openalex-key'
export const openAlexKey = () => localStorage.getItem(KEY) ?? ''
export const setOpenAlexKey = (key: string) =>
  key.trim() ? localStorage.setItem(KEY, key.trim()) : localStorage.removeItem(KEY)

export interface FoundPaper {
  /** OpenAlex id, such as W2766208183 */
  id: string
  title: string
  authors: string
  year: string
  journal?: string
  doi?: string
  abstract?: string
  /** Shown when it changes how the paper should be read */
  kind?: string
  retracted: boolean
  citedBy: number
  /** The publisher's page, or OpenAlex's own when there is no DOI */
  page: string
  /** A copy that is free to read, when OpenAlex knows one */
  free?: string
  csl: NonNullable<Source['csl']>
}

interface Place {
  landing_page_url?: string | null
  pdf_url?: string | null
  source?: { display_name?: string | null; host_organization_name?: string | null } | null
}
interface Work {
  id: string
  doi?: string | null
  title?: string | null
  authorships?: Array<{ raw_author_name?: string | null; author?: { display_name?: string | null } }>
  publication_year?: number | null
  primary_location?: Place | null
  best_oa_location?: Place | null
  biblio?: { volume?: string | null; issue?: string | null; first_page?: string | null; last_page?: string | null }
  type?: string | null
  is_retracted?: boolean
  cited_by_count?: number
  abstract_inverted_index?: Record<string, number[]> | null
}

/** The daily allowance is used up, so only waiting or a personal key will help. */
export class AllowanceUsed extends Error {}
/** The key was refused. */
export class KeyRefused extends Error {}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))
let last = 0

export async function searchOpenAlex(words: string, waiting: (seconds: number) => void): Promise<FoundPaper[]> {
  const query = new URLSearchParams({ 'search.semantic': words.slice(0, LONGEST), per_page: '25', select: FIELDS })
  const key = openAlexKey()
  for (let attempt = 1; ; attempt++) {
    // One search a second is the most OpenAlex allows.
    await pause(Math.max(0, last + 1100 - Date.now()))
    last = Date.now()
    let res: Response
    try {
      res = await fetch(API + '?' + query, {
        // In a header, the key stays out of addresses and logs.
        headers: key ? { Authorization: 'Bearer ' + key } : undefined,
        referrerPolicy: 'no-referrer',
        credentials: 'omit',
        signal: AbortSignal.timeout(30000),
      })
    } catch {
      throw Error('OpenAlex could not be reached. Check your connection, then try again.')
    }
    if (res.ok) {
      const { results } = (await res.json()) as { results?: Work[] }
      return (results ?? []).flatMap((work) => read(work) ?? [])
    }
    if (res.status === 401 || res.status === 403)
      throw new KeyRefused(
        key
          ? 'OpenAlex did not accept your key. If it is new, open the link in the email they sent you first.'
          : 'OpenAlex is asking for a key. You can add a free one below.',
      )
    if (res.status === 429) {
      const body = (await res.json().catch(() => ({}))) as { reason?: string; message?: string }
      const seconds = Number(res.headers.get('Retry-After')) || Number(/(\d+) ?s\b/.exec(body.message ?? '')?.[1]) || 5
      if (body.reason === 'daily_budget' || seconds > 300) {
        const reset = Number(res.headers.get('X-RateLimit-Reset'))
        throw new AllowanceUsed(
          (key ? 'Your free searches for today are used up.' : 'The free searches for this network are used up for today.') +
            (reset ? ' They return in about ' + inWords(reset) + '.' : ''),
        )
      }
      if (attempt < 3 && seconds <= 20) {
        waiting(seconds)
        await pause(seconds * 1000)
        continue
      }
      throw Error('OpenAlex is busy at the moment. Try again in a minute.')
    }
    throw Error('OpenAlex could not answer that search. Try again, or change the words.')
  }
}

const inWords = (seconds: number) => {
  const hours = Math.round(seconds / 3600)
  if (hours) return hours === 1 ? 'an hour' : hours + ' hours'
  return Math.max(1, Math.round(seconds / 60)) + ' min'
}

/** Titles and abstracts can hold markup such as <i> and &amp;. Nothing in a parsed document runs or loads. */
const plain = (html: string) =>
  (new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '').replace(/\s+/g, ' ').trim()

/** OpenAlex gives abstracts as each word with its places. */
function abstractOf(index: Work['abstract_inverted_index']) {
  if (!index) return undefined
  const words: string[] = []
  for (const [word, places] of Object.entries(index)) for (const at of places) if (at < 5000) words[at] = word
  return plain(words.filter(Boolean).join(' ')).replace(/^abstract[:.]?\s+/i, '') || undefined
}

function nameOf(name: string) {
  if (name.includes(',')) {
    const [family, ...given] = name.split(',')
    return { family: family.trim(), given: given.join(',').trim() }
  }
  const parts = name.split(/\s+/)
  let at = parts.length - 1
  // Keep "van der Berg" together
  while (at > 1 && /^\p{Ll}+$/u.test(parts[at - 1])) at--
  return { family: parts.slice(at).join(' '), given: parts.slice(0, at).join(' ') }
}

const CSL_TYPE: Record<string, string> = {
  article: 'article-journal',
  review: 'article-journal',
  letter: 'article-journal',
  editorial: 'article-journal',
  preprint: 'article',
  book: 'book',
  'book-chapter': 'chapter',
  dissertation: 'thesis',
  report: 'report',
}
const KIND: Record<string, string> = {
  review: 'Review of other studies',
  preprint: 'Preprint, not peer reviewed',
  letter: 'Letter',
  editorial: 'Editorial',
  book: 'Book',
  'book-chapter': 'Book chapter',
  dissertation: 'Thesis',
  report: 'Report',
}

const secure = (url?: string | null) => (url && /^https:\/\//i.test(url) ? url : undefined)

function read(work: Work): FoundPaper | undefined {
  const title = plain(work.title ?? '')
  const id = /W\d+$/.exec(work.id)?.[0]
  const type = work.type ?? 'article'
  // Datasets, peer reviews, indexes and the like are not papers.
  if (!title || !id || !CSL_TYPE[type]) return undefined
  const names = (work.authorships ?? [])
    .map((a) => plain(a.author?.display_name || a.raw_author_name || ''))
    .filter(Boolean)
    .map(nameOf)
  const doi = work.doi?.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
  const place = work.primary_location?.source
  const journal = place?.display_name ?? undefined
  const { volume, issue, first_page: first, last_page: end } = work.biblio ?? {}
  const abstract = abstractOf(work.abstract_inverted_index)
  const free = work.best_oa_location
  const csl: FoundPaper['csl'] = {
    type: CSL_TYPE[type],
    title,
    author: names,
    issued: work.publication_year ? { 'date-parts': [[work.publication_year]] } : undefined,
    'container-title': journal,
    publisher: place?.host_organization_name ?? undefined,
    volume: volume ?? undefined,
    issue: issue ?? undefined,
    page: first ? (end && end !== first ? first + '-' + end : first) : undefined,
    DOI: doi,
    abstract,
  }
  for (const field of Object.keys(csl)) if (csl[field] === undefined) delete csl[field]
  return {
    id,
    title,
    authors: names.map((n) => [n.given, n.family].filter(Boolean).join(' ')).join(' & ') || 'Unknown author',
    year: work.publication_year ? String(work.publication_year) : 'n.d.',
    journal,
    doi,
    abstract,
    kind: KIND[type],
    retracted: !!work.is_retracted,
    citedBy: work.cited_by_count ?? 0,
    page: doi ? 'https://doi.org/' + encodeURI(doi) : 'https://openalex.org/' + id,
    free: secure(free?.pdf_url) ?? secure(free?.landing_page_url),
    csl,
  }
}
