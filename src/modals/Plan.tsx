import { useState } from 'react'
import { useApp, setState, setUI } from '../store'
import { addSection, lastPaper, openDraft } from '../model/work'
import { totalWords, spineBlocks, citedSources } from '../model/derive'
import { openReader } from '../reader/openReader'
import type { Block } from '../model/types'
import { StitchGlyph } from '../components/glyphs'
import '../styles/work.css'

export function Passage({ block }: { block: Block }) {
  const s = useApp()
  const h = s.highlights.find((x) => x.id === block.passageId)
  const paper = h && s.sources.find((x) => x.id === h.sourceId)
  if (!h || !paper || s.stitches.some((x) => x.blockId === block.id && x.highlightId === h.id)) return null
  return (
    <aside className="working-note">
      <button
        className="tk-link"
        onClick={() => {
          setUI({
            overlay: null,
            returnToDesk: {
              tab: 'Manuscript',
              filter: '',
              scroll: document.querySelector('.writing-desk .tk-scroll')?.scrollTop || 0,
            },
          })
          openReader(paper.id, h.id)
        }}
      >
        {paper.title} · p. {h.page} →
      </button>
      <blockquote>{h.text}</blockquote>
      {h.note && <p>{h.note}</p>}
      <span>
        Write in your own words, then choose Cite to link this passage. This note stays out of your export.
      </span>
      <button
        className="tk-link"
        onClick={() =>
          setState({ blocks: s.blocks.map((b) => (b.id === block.id ? { ...b, passageId: undefined } : b)) })
        }
      >
        Put away
      </button>
    </aside>
  )
}

export function Plan({ review }: { review: () => void }) {
  const s = useApp()
  const [done, finish] = useState('')
  const [more, expand] = useState(false)
  const next = s.thesis.nextStep || ''
  const setNext = (nextStep: string) => setState((a) => ({ thesis: { ...a.thesis, nextStep } }))
  const current = s.blocks.find((b) => b.id === s.thesis.lastBlock && !b.reserved)
  const paper = lastPaper(s) ?? s.sources.at(-1)
  const checks = s.stitches.filter((x) => x.reviewText)
  const fresh = new Set(s.stitches.map((x) => x.highlightId))
  // Old demo projects have generated placeholder lines. Leave stored records untouched.
  const unused = s.highlights
    .filter(
      (h) =>
        !fresh.has(h.id) &&
        !(h.id.startsWith('hl-') && h.text.startsWith('A passage marked while reading ') && !h.note),
    )
    .reverse()
  const draft = spineBlocks(s).filter((b) => !b.reserved)
  const block = current ?? draft.find((b) => b.sentences.some((t) => t.text.trim())) ?? draft[0]
  const words = totalWords(s),
    cited = citedSources(s).length
  const read = (id: string, h?: string) => {
    setUI({
      overlay: null,
      returnToDesk: {
        tab: 'Plan',
        filter: '',
        scroll: document.querySelector('.writing-desk .tk-scroll')?.scrollTop || 0,
      },
    })
    openReader(id, h)
  }
  return (
    <div className="session">
      <h2>{block || paper ? 'Pick up where you left off.' : 'Start your research.'}</h2>
      <p>
        {words.toLocaleString()} manuscript {words === 1 ? 'word' : 'words'} · {cited} of {s.sources.length}{' '}
        {s.sources.length === 1 ? 'source' : 'sources'} cited
      </p>
      <div className="next-sheet">
        <label htmlFor="next-session">
          <StitchGlyph size={19} /> Next time
        </label>
        <textarea
          id="next-session"
          rows={2}
          maxLength={500}
          value={next}
          placeholder="What would you like to tackle next?"
          onChange={(e) => {
            finish('')
            setNext(e.target.value)
          }}
        />
        <div>
          <span>Included in backups · Left out of exports</span>
          {next.trim() ? (
            <button
              className="tk-link"
              onClick={() => {
                finish(next)
                setNext('')
              }}
            >
              Mark done
            </button>
          ) : done ? (
            <button
              className="tk-link"
              onClick={() => {
                setNext(done)
                finish('')
              }}
            >
              Undo
            </button>
          ) : null}
        </div>
      </div>
      {checks.length > 0 && (
        <button className="check-links" onClick={review}>
          Check {checks.length} edited citation {checks.length === 1 ? 'link' : 'links'} →
        </button>
      )}
      <div className="resume-options">
        <button onClick={() => (block ? openDraft(block.id) : addSection())}>
          <span>{current ? 'Resume writing' : block ? 'Open manuscript' : 'Start writing'} →</span>
          <strong>{block?.kicker || (block ? 'Untitled section' : 'First section')}</strong>
          {block && (
            <em>
              {block.sentences
                .map((x) => x.text)
                .join('')
                .trim()
                .slice(0, 180) || 'Continue your draft'}
            </em>
          )}
        </button>
        <button onClick={() => (paper ? read(paper.id) : setUI({ overlay: 'import' }))}>
          <span>{paper?.lastOpenedAt ? 'Resume reading' : paper ? 'Open source' : 'Import source'} →</span>
          <strong>{paper?.title || 'Add a paper'}</strong>
          <em>
            {paper
              ? [paper.authors, paper.year, paper.lastPage ? 'p. ' + paper.lastPage : '']
                  .filter(Boolean)
                  .join(' · ')
              : 'PDF, BibTeX, RIS or CSL JSON'}
          </em>
        </button>
      </div>
      {unused.length > 0 && (
        <section className="waiting">
          <h3>
            Highlights to revisit <span>({unused.length})</span>
          </h3>
          <p>These passages have no citation yet. Choose one to read or write alongside.</p>
          {unused.slice(0, more ? undefined : 3).map((h) => {
            const src = s.sources.find((x) => x.id === h.sourceId)
            const started = s.blocks.find((b) => b.passageId === h.id)
            return (
              <article key={h.id}>
                <button className="tk-link" onClick={() => read(h.sourceId, h.id)}>
                  {src?.title} · p. {h.page} →
                </button>
                <blockquote>{h.text}</blockquote>
                {h.note && <p>{h.note}</p>}
                <button className="tk-btn" onClick={() => addSection(h.id)}>
                  {started ? 'Continue draft' : 'Write from passage'}
                </button>
              </article>
            )
          })}
          {unused.length > 3 && (
            <button className="tk-link" onClick={() => expand(!more)}>
              {more ? 'Show fewer' : 'Show all ' + unused.length + ' passages'}
            </button>
          )}
        </section>
      )}
      <div className="session-tools">
        <button className="tk-link" onClick={() => setUI({ overlay: null, view: 'library' })}>
          Library
        </button>
        <button className="tk-link" onClick={() => setUI({ overlay: 'import' })}>
          Import a source
        </button>
        <button className="tk-link" onClick={() => setUI({ overlay: 'vault' })}>
          Backups
        </button>
      </div>
    </div>
  )
}
