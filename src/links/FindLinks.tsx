import { useState } from 'react'
import { StitchGlyph } from '../components/glyphs'
import type { ThreadType } from '../model/types'
import { FindPapers } from '../papers/FindPapers'
import { closeReader, openReader } from '../reader/openReader'
import { setUI, useApp, type LinkSuggestion, type UIState } from '../store'
import { accept, decline, findLinks, linksOn, setLinksOn, suggestionsFor, uncited, type LinkQuery } from './links'
import '../styles/links.css'

type From = NonNullable<UIState['judging']>['from']
type Return = UIState['returnToDesk']

/** Look through the writer's own papers for passages about these words. */
export function FindLinks({
  queries,
  from,
  label = 'Find passages',
  back,
}: {
  queries: LinkQuery[]
  from: From
  label?: string
  /** In the manuscript, how to return to the same place after reading */
  back?: () => Return
}) {
  const { links } = useApp().ui
  const [asking, ask] = useState(false)
  const mine = links.busy?.keys.some((key) => queries.some((q) => q.key === key))
  const searched = queries.filter((q) => suggestionsFor(q))
  const some = searched.some((q) => suggestionsFor(q)!.length)
  return (
    <div className="find-links">
      <button
        className="tk-link look"
        disabled={!!links.busy || !queries.length}
        onClick={() => {
          if (linksOn()) void findLinks(queries)
          else ask(!asking)
        }}
      >
        <StitchGlyph /> {searched.length && searched.length === queries.length ? 'Look again' : label}
      </button>
      {asking && (
        <div className="notice">
          <strong>Search your own papers, for free</strong>
          <p>
            Tokasi downloads a small matching model once from Hugging Face, about 40 MB. It then reads the PDFs in
            this thesis on this device. A paper takes under a minute and a long textbook about five, once. Your
            papers and your writing are not sent anywhere. It works best in English.
          </p>
          <button
            className="tk-btn primary"
            onClick={() => {
              setLinksOn(true)
              ask(false)
              void findLinks(queries)
            }}
          >
            Download and search
          </button>{' '}
          <button className="tk-link" onClick={() => ask(false)}>
            Not now
          </button>
        </div>
      )}
      {mine && (
        <p role="status" className="links-status">
          {links.busy!.label}
          {links.busy!.percent !== undefined ? ' · ' + links.busy!.percent + '%' : '…'}
        </p>
      )}
      {!links.busy && links.error && (
        <p role="alert" className="links-status">
          {links.error}
        </p>
      )}
      {!mine &&
        searched.map((q) => {
          const items = suggestionsFor(q)!
          if (!items.length) return null
          return (
            <section key={q.key} className="suggested" aria-label={'Passages about: ' + q.text}>
              {queries.length > 1 && <p className="your-words">{q.text}</p>}
              {items.map((item) => (
                <Suggestion key={item.id} item={item} from={from} back={back} />
              ))}
            </section>
          )
        })}
      {!mine && searched.length > 0 && !some && <p>Nothing Tokasi could read in your papers comes close to these words.</p>}
      {!mine && searched.length > 0 && <Unread />}
    </div>
  )
}

function Unread() {
  const a = useApp()
  const titles = a.sources.filter((s) => a.ui.links.unread?.includes(s.id)).map((s) => s.title)
  if (!titles.length) return null
  return (
    <details className="unread">
      <summary>
        {titles.length} {titles.length === 1 ? 'source has' : 'sources have'} little or no text to search
      </summary>
      <p>These have no PDF, or are mostly scanned pages without selectable text: {titles.join('; ')}.</p>
    </details>
  )
}

export function judge(item: LinkSuggestion, from: From, back?: Return) {
  // A message left over from the last screen would cover the verdict on a phone.
  setUI({ returnToDesk: back, toast: null })
  openReader(item.sourceId, item.highlightId, { item, from })
}

const firstAuthor = (authors: string) => {
  const [first, ...rest] = authors.split(/,|&/)
  return first.trim() + (rest.length ? ' et al.' : '')
}

function Suggestion({ item, from, back }: { item: LinkSuggestion; from: From; back?: () => Return }) {
  const a = useApp()
  const source = a.sources.find((s) => s.id === item.sourceId)
  return (
    <article className="suggestion">
      <small>
        {source && firstAuthor(source.authors)} {source?.year} · p. {item.page}
      </small>
      <blockquote>{item.text}</blockquote>
      <footer>
        <button className="tk-btn" onClick={() => judge(item, from, back?.())}>
          Read it in the paper →
        </button>
        <button className="tk-link" onClick={() => void decline(item)}>
          Not relevant
        </button>
      </footer>
    </article>
  )
}

/** In Review: every sentence with no citation, checked against the whole library at once. */
export function MissingLinks() {
  const a = useApp()
  const queries = uncited()
  if (!queries.length) return null
  const one = queries.length === 1
  return (
    <section className="missing-links">
      <h3>Links you may be missing</h3>
      <p>
        {one ? 'One sentence has' : queries.length + ' sentences have'} no citation. Look for{' '}
        {a.sources.length ? 'passages in your own papers' : 'papers'} that support or challenge {one ? 'it' : 'them'}.
      </p>
      {a.sources.length > 0 && <FindLinks queries={queries} from="review" label="Look through my papers" />}
      <FindPapers queries={queries} />
    </section>
  )
}

const VERDICTS: Array<[ThreadType, string]> = [
  ['supports', 'It supports this'],
  ['contradicts', 'It contradicts this'],
  ['cites', 'It’s background'],
]

/** Beside the open paper: the passage has been read in place, so now the writer can say what it does. */
export function Judge({
  passage,
}: {
  /** What will be highlighted: the writer's own selection, or the suggested passage */
  passage?: { text: string; page: number; rects?: number[][] }
}) {
  const a = useApp()
  const item = a.ui.judging?.item
  if (!item) return null
  const note = a.voiceNotes.find((v) => v.id === item.key)
  const words = note?.text ?? a.blocks.flatMap((b) => b.sentences).find((s) => s.id === item.key)?.text
  if (!words) return null
  const link = (type: ThreadType, done: string) => {
    const ok = accept(item, type, passage ?? { text: item.text, page: item.page })
    setUI({ toast: ok ? done : 'That sentence is no longer in your draft.' })
    closeReader()
  }
  return (
    <section className="judge" aria-label="Your verdict">
      <p>
        <small>{note ? 'YOU SAID' : 'YOU WROTE'}</small>
        {words}
      </p>
      <div>
        {note ? (
          <button className="tk-btn primary" onClick={() => link('cites', 'Your note now sits beside this passage.')}>
            Attach my note here
          </button>
        ) : (
          VERDICTS.map(([type, label]) => (
            <button key={type} className="tk-btn" onClick={() => link(type, 'Linked to your sentence.')}>
              {label}
            </button>
          ))
        )}
        <button
          className="tk-link"
          onClick={() => {
            void decline(item)
            closeReader()
          }}
        >
          Not relevant
        </button>
      </div>
    </section>
  )
}
