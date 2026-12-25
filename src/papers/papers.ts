import { declinedIds, rememberDeclined, type LinkQuery } from '../links/links'
import { squash } from '../links/passages'
import type { Source } from '../model/types'
import { freeSpot } from '../model/work'
import { getState, newId, setState, setUI } from '../store'
import { AllowanceUsed, KeyRefused, searchOpenAlex, type FoundPaper } from './openalex'

const sameDoi = (a?: string, b?: string) => !!a && !!b && a.toLowerCase() === b.toLowerCase()
export const inLibrary = (sources: Source[], paper: { title: string; doi?: string }) =>
  sources.find((s) => sameDoi(s.doi, paper.doi) || squash(s.title) === squash(paper.title))

const declineId = (sentence: string, paper: FoundPaper) => 'paper|' + squash(sentence) + '|' + paper.id

let running = false
/** Look up one sentence. `words` is what the writer chose to send, which may not be the sentence itself. */
export async function findPapers({ key, text }: LinkQuery, words: string) {
  if (running) return
  running = true
  const thesisId = getState().thesis.id
  const show = (papers: Partial<ReturnType<typeof getState>['ui']['papers']>) => {
    if (getState().thesis.id === thesisId) setUI((u) => ({ papers: { ...u.papers, ...papers } }))
  }
  show({ busy: { key, label: 'Searching OpenAlex…' }, problem: undefined })
  try {
    const found = await searchOpenAlex(words, (seconds) =>
      show({ busy: { key, label: 'OpenAlex is busy. Trying again in ' + seconds + ' seconds…' } }),
    )
    const declined = await declinedIds()
    const { sources } = getState()
    const titles = new Set<string>()
    const fresh = found.filter((paper) => {
      const title = squash(paper.title)
      // A preprint and its published version often both appear. The better match comes first.
      if (titles.has(title) || declined.has(declineId(text, paper)) || inLibrary(sources, paper)) return false
      titles.add(title)
      return true
    })
    const owned = [...new Set(found.map((paper) => inLibrary(sources, paper)?.id).filter((id) => id !== undefined))]
    if (getState().thesis.id === thesisId)
      setUI((u) => ({
        papers: { ...u.papers, found: { ...u.papers.found, [key]: { text, words, items: fresh, owned } } },
      }))
  } catch (e) {
    show({
      problem: {
        key,
        message: e instanceof Error ? e.message : 'The search stopped. Try again.',
        wantsKey: e instanceof AllowanceUsed || e instanceof KeyRefused,
      },
    })
  } finally {
    running = false
    setUI((u) => ({ papers: { ...u.papers, busy: undefined } }))
  }
}

/** What was found, unless the sentence has changed since. */
export function papersFor({ key, text }: LinkQuery) {
  const result = getState().ui.papers.found[key]
  return result?.text === text.trim() ? result : undefined
}

export async function declinePaper({ key, text }: LinkQuery, paper: FoundPaper) {
  setUI((u) => {
    const result = u.papers.found[key]
    if (!result) return {}
    const items = result.items.filter((x) => x.id !== paper.id)
    return { papers: { ...u.papers, found: { ...u.papers.found, [key]: { ...result, items } } } }
  })
  await rememberDeclined(declineId(text, paper))
}

/** Keep it to read. It is not linked to anything: that waits until the writer has read it. */
export function savePaper(paper: FoundPaper, sentence: string) {
  const s = getState()
  if (inLibrary(s.sources, paper)) return
  const { viewport: v } = s.thesis
  const centre = { x: (innerWidth * 0.3 - v.x) / v.zoom, y: (innerHeight * 0.34 - v.y) / v.zoom }
  const family = (paper.csl.author as Array<{ family: string }>)[0]?.family ?? 'unknown'
  const base = '@' + (squash(family) || 'unknown') + (/\d/.test(paper.year) ? paper.year : '')
  const taken = new Set(s.sources.map((x) => x.citationKey))
  let citationKey = base
  for (let n = 98; taken.has(citationKey); n++) citationKey = base + (n <= 122 ? String.fromCharCode(n) : n)
  const source: Source = {
    id: newId('src'),
    title: paper.title,
    authors: paper.authors,
    year: paper.year,
    journal: paper.journal,
    citationKey,
    doi: paper.doi,
    csl: paper.csl,
    position: freeSpot(s, centre, 200, 130),
    unread: true,
    foundFor: sentence,
  }
  setState({ sources: [...s.sources, source] })
  setUI({ toast: 'Saved to your library as not read yet.' })
}
