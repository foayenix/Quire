import { Cite } from '@citation-js/core'
import '@citation-js/plugin-bibtex'
import '@citation-js/plugin-ris'
import { getState, setState, setUI, newId } from '../store'
import type { Source } from './types'

export async function importReferences(file: File) {
  const state = getState()
  const content = await file.text()
  const data = new Cite(file.name.toLowerCase().endsWith('.json') ? JSON.parse(content) : content).data
  if (!data.length || data.length > 1000) throw Error('Use a file with 1–1000 records.')
  const key = (s: string) => s.toLowerCase().replace(/\s/g, '')
  const seen = new Set(state.sources.flatMap((s) => [key(s.title + s.year), key(s.doi || s.title + s.year)]))
  const added: Source[] = []
  for (const item of data) {
    const title = String(item.title || '').trim(),
      year = String(item.issued?.['date-parts']?.[0]?.[0] || 'n.d.')
    if (!title || seen.has(key(title + year)) || (item.DOI && seen.has(key(item.DOI)))) continue
    const authors =
      item.author?.map((a) => a.literal || [a.given, a.family].filter(Boolean).join(' ')).join(' & ') ||
      'Unknown author'
    const index = state.sources.length + added.length
    const csl = JSON.parse(JSON.stringify(item))
    delete csl._graph
    added.push({
      id: newId('src'),
      title,
      authors,
      year,
      citationKey: '@' + String(item.id || index),
      doi: item.DOI,
      csl,
      position: { x: 70 + 230 * Math.floor(index / 7), y: 135 + (index % 7) * 130 },
      unread: true,
    })
    seen.add(key(title + year))
    if (item.DOI) seen.add(key(item.DOI))
  }
  if (getState().thesis.id !== state.thesis.id || getState().ui.overlay !== 'import') return
  setState({ sources: [...state.sources, ...added] })
  setUI({
    overlay: null,
    toast:
      added.length +
      ' references added · ' +
      (data.length - added.length) +
      ' duplicate or untitled records skipped.',
  })
}
