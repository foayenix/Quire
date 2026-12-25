import { useId, useState } from 'react'
import { SearchIcon } from '../components/glyphs'
import type { LinkQuery } from '../links/links'
import type { Source } from '../model/types'
import { openReader } from '../reader/openReader'
import { setState, setUI, useApp, type UIState } from '../store'
import { LONGEST, openAlexKey, setOpenAlexKey, type FoundPaper } from './openalex'
import { declinePaper, findPapers, inLibrary, papersFor, savePaper } from './papers'
import '../styles/papers.css'

const FIRST = 5
type Back = () => UIState['returnToDesk']

/** Look beyond the writer's library, one sentence at a time, for papers they may have missed. */
export function FindPapers({ queries, back }: { queries: LinkQuery[]; back?: Back }) {
  const a = useApp()
  const { papers } = a.ui
  const [open, show] = useState(() => queries.some((q) => papersFor(q)))
  const [chosen, choose] = useState<string>()
  // Come back to the sentence that was being looked up.
  const query =
    queries.find((q) => q.key === chosen) ??
    queries.find((q) => papersFor(q) || papers.busy?.key === q.key) ??
    queries[0]
  if (!query) return null
  return (
    <div className="find-papers">
      <button className="tk-link look" aria-expanded={open} onClick={() => show(!open)}>
        <SearchIcon size={13} color="currentColor" /> Find papers I don’t have
      </button>
      {open && (
        <div className="papers-panel">
          {queries.length > 1 && (
            <label>
              Which sentence?
              <select className="tk-btn" value={query.key} onChange={(e) => choose(e.target.value)}>
                {queries.map((q) => (
                  <option key={q.key} value={q.key}>
                    {q.text.length > 90 ? q.text.slice(0, 88).trimEnd() + '…' : q.text}
                  </option>
                ))}
              </select>
            </label>
          )}
          <Ask key={query.key + query.text} query={query} />
          <Results key={'found' + query.key} query={query} back={back} />
        </div>
      )}
    </div>
  )
}

function Ask({ query }: { query: LinkQuery }) {
  const { papers } = useApp().ui
  const before = papersFor(query)
  const [words, edit] = useState(before?.words ?? query.text.trim().slice(0, LONGEST))
  const [key, saveKey] = useState(openAlexKey)
  const id = useId()
  const busy = papers.busy?.key === query.key
  const problem = papers.problem?.key === query.key ? papers.problem : undefined
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void findPapers(query, words.trim())
      }}
    >
      <label htmlFor={id}>These words will be sent to OpenAlex</label>
      <textarea id={id} value={words} maxLength={LONGEST} rows={3} onChange={(e) => edit(e.target.value)} />
      <p>
        OpenAlex is a free, public index of research. It keeps searches with your internet address for three months,
        so take out anything private. Nothing else you wrote is sent. A full sentence works better than a few
        keywords.
      </p>
      <button className="tk-btn primary" disabled={!!papers.busy || !words.trim()}>
        {before ? 'Search again' : 'Search for papers'}
      </button>
      {busy && (
        <p role="status" className="papers-status">
          {papers.busy!.label}
        </p>
      )}
      {!busy && problem && (
        <p role="alert" className="papers-status">
          {problem.message}
        </p>
      )}
      {(problem?.wantsKey || key) && (
        <div className="papers-key">
          <label>
            Your free OpenAlex key
            <input
              className="tk-search"
              type="password"
              autoComplete="off"
              value={key}
              onChange={(e) => {
                saveKey(e.target.value)
                setOpenAlexKey(e.target.value)
              }}
            />
          </label>
          <p>
            A key gives you your own daily searches, about ten times as many.{' '}
            <a href="https://openalex.org/settings/api-key" target="_blank" rel="noopener noreferrer">
              Get one from OpenAlex ↗
            </a>{' '}
            It stays on this device and is left out of backups. OpenAlex will then know the searches are yours.
          </p>
        </div>
      )}
    </form>
  )
}

function Results({ query, back }: { query: LinkQuery; back?: Back }) {
  const a = useApp()
  const [shown, more] = useState(FIRST)
  const result = papersFor(query)
  if (!result || a.ui.papers.busy?.key === query.key) return null
  const owned = a.sources.filter((s) => result.owned.includes(s.id))
  return (
    <section className="found-papers" aria-label="Papers you may have missed">
      {result.items.length ? (
        <>
          <h4>Papers you may have missed</h4>
          <p>
            These are about the same subject. Some may disagree with you, and Tokasi cannot tell you which. None of
            them counts as evidence until you have read it.
          </p>
        </>
      ) : (
        <p>No new papers came up. That does not mean nobody has studied it. Try saying it another way.</p>
      )}
      {result.items.slice(0, shown).map((paper) => (
        <Found key={paper.id} paper={paper} query={query} saved={inLibrary(a.sources, paper)} back={back} />
      ))}
      {result.items.length > shown && (
        <button className="tk-btn" onClick={() => more(shown + FIRST)}>
          Show more
        </button>
      )}
      {owned.length > 0 && (
        <details>
          <summary>
            {owned.length} more {owned.length === 1 ? 'is' : 'are'} already in your library
          </summary>
          <ul>
            {owned.map((s) => (
              <li key={s.id}>
                <button className="tk-link" onClick={() => read(s.id, back)}>
                  {s.title}
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}

function read(id: string, back?: Back) {
  setUI({ returnToDesk: back?.(), overlay: null, toast: null })
  openReader(id)
}

function Found({ paper, query, saved, back }: { paper: FoundPaper; query: LinkQuery; saved?: Source; back?: Back }) {
  const names = paper.authors.split(' & ')
  return (
    <article className="found-paper">
      <h5>{paper.title}</h5>
      <small>
        {[
          names[0] + (names.length > 1 ? ' et al.' : ''),
          paper.year,
          paper.journal,
          paper.kind,
          'cited ' + paper.citedBy.toLocaleString('en-GB') + (paper.citedBy === 1 ? ' time' : ' times'),
        ]
          .filter(Boolean)
          .join(' · ')}
      </small>
      {paper.retracted && <p className="retracted">Retracted. The journal has withdrawn this paper.</p>}
      {paper.abstract ? (
        <details>
          <summary>Read the abstract</summary>
          <p>{paper.abstract}</p>
        </details>
      ) : (
        <p>OpenAlex has no abstract for this one.</p>
      )}
      <footer>
        {saved ? (
          <button className="tk-btn" onClick={() => read(saved.id, back)}>
            {saved.unread ? 'In your library · not read yet' : 'In your library'} →
          </button>
        ) : (
          <button className="tk-btn" onClick={() => savePaper(paper, query.text.trim())}>
            Save to read
          </button>
        )}
        <Away paper={paper} />
        {!saved && (
          <button className="tk-link" onClick={() => void declinePaper(query, paper)}>
            Not relevant
          </button>
        )}
      </footer>
    </article>
  )
}

function Away({ paper }: { paper: { page: string; free?: string } }) {
  return (
    <>
      {paper.free && (
        <a href={paper.free} target="_blank" rel="noopener noreferrer">
          Free copy ↗
        </a>
      )}
      <a href={paper.page} target="_blank" rel="noopener noreferrer">
        {paper.page.startsWith('https://doi.org') ? 'Publisher’s page ↗' : 'OpenAlex page ↗'}
      </a>
    </>
  )
}

/** In the Reader, for a source with no PDF yet: what is known about it, and what is still to do. */
export function AwaitingPdf({ source }: { source: Source }) {
  const abstract = typeof source.csl?.abstract === 'string' ? source.csl.abstract : undefined
  const doi = source.doi?.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
  return (
    <div className="awaiting-pdf">
      {source.foundFor && (
        <p>
          <small>YOU WERE LOOKING FOR PAPERS ABOUT</small>
          {source.foundFor}
        </p>
      )}
      {abstract && (
        <p>
          <small>ABSTRACT</small>
          {abstract}
        </p>
      )}
      {doi && (
        <a href={'https://doi.org/' + encodeURI(doi)} target="_blank" rel="noopener noreferrer">
          Publisher’s page ↗
        </a>
      )}
      {source.unread && (
        <button
          className="tk-link"
          onClick={() =>
            setState((s) => ({ sources: s.sources.map((x) => (x.id === source.id ? { ...x, unread: false } : x)) }))
          }
        >
          I’ve read this elsewhere
        </button>
      )}
    </div>
  )
}
