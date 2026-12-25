import { FindLinks } from '../links/FindLinks'
import { searchable } from '../links/links'
import { FindPapers } from '../papers/FindPapers'
import { SpokenOrigin } from '../voice/VoiceNotes'
import { Plan, Passage } from './Plan'
import { addSection } from '../model/work'
import { AddReference, WritingField } from './DraftTools'
import { SavedIndicator } from '../canvas/SavedIndicator'
import { useLayoutEffect, useRef, useState } from 'react'
import { setState, setUI, useApp } from '../store'
import { footnoteNumbers, spineBlocks } from '../model/derive'
import { editBlock } from '../model/edit'
import { openReader } from '../reader/openReader'
import type { Stitch } from '../model/types'

export function Desk() {
  const a = useApp()
  const [tab, select] = useState(a.ui.returnToDesk?.tab || 'Manuscript'),
    [filter, search] = useState(a.ui.returnToDesk?.filter || '')
  const [reading, read] = useState(false)
  const scroll = useRef<HTMLDivElement>(null)
  const back = useRef(a.ui.returnToDesk)
  const numbers = footnoteNumbers(a)
  useLayoutEffect(() => {
    if (scroll.current) scroll.current.scrollTop = back.current?.scroll || 0
    if (back.current) setUI({ returnToDesk: undefined })
    back.current = undefined
  }, [tab])
  useLayoutEffect(() => {
    const id = a.ui.draftTarget
    if (!id) return
    if (tab !== 'Manuscript' || reading) {
      select('Manuscript')
      read(false)
      return
    }
    const node = Array.from(scroll.current?.querySelectorAll<HTMLElement>('.draft') || []).find(
      (n) => n.dataset.draft === id,
    )
    const field = node?.querySelector<HTMLTextAreaElement>('[aria-label="Manuscript text"]')
    if (field) {
      field.focus({ preventScroll: true })
      field.setSelectionRange(field.value.length, field.value.length)
      node?.scrollIntoView({ block: 'start' })
      field.scrollIntoView({ block: 'nearest' })
    }
    setUI({ draftTarget: undefined })
  }, [a.ui.draftTarget, tab, reading])
  function evidence(sentence: string) {
    select('Evidence')
    search(sentence.trim())
    if (scroll.current) scroll.current.scrollTop = 0
  }
  const here = () => ({ tab, filter, scroll: scroll.current?.scrollTop || 0 })
  const ordered = spineBlocks(a).filter((b) => !b.reserved)
  const all = ordered.concat(a.blocks.filter((b) => !b.reserved && b.spineIndex === null))
  const linked = a.stitches.filter((st) => st.reviewText)
  const sentences = all
    .flatMap((b) =>
      b.sentences.map((s) => ({
        ...s,
        block: b,
        links: a.stitches.filter((x) => x.blockId === b.id && x.sentenceId === s.id),
      })),
    )
    .filter((s) => s.text.trim() || s.links.length)
  const total = sentences.filter((s) => s.links.length).length
  function change(st: Stitch, patch: Partial<Stitch>) {
    setState((s) => ({ stitches: s.stitches.map((x) => (x.id === st.id ? { ...x, ...patch } : x)) }))
  }
  function link(st: Stitch) {
    const src = a.sources.find((s) => s.id === st.sourceId)
    const h = a.highlights.find((t) => t.id === st.highlightId)
    const sentence = sentences.find((t) => t.id === st.sentenceId)
    return (
      <div className={st.reviewText ? 'notice' : 'reference'} key={st.id}>
        {st.reviewText && (
          <>
            <small>CHECK EDITED CLAIM</small>
            <p>Before · {st.reviewText}</p>
            <p>Now · {sentence?.text || 'Removed'}</p>
          </>
        )}
        <button
          className="tk-link"
          onClick={() => {
            setUI({ overlay: null, returnToDesk: here() })
            openReader(st.sourceId, st.highlightId)
          }}
        >
          {src?.authors} ({src?.year}) · {src?.title} {h ? ' · p. ' + h.page : ''} →
        </button>
        {h && <blockquote>{h.text}</blockquote>}
        <select
          aria-label="Relationship"
          value={st.type}
          onChange={(e) => change(st, { type: e.target.value as Stitch['type'] })}
        >
          {['cites', 'supports', 'contradicts'].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <select
          aria-label="Attach to sentence"
          value={st.sentenceId}
          onChange={(e) => {
            const t = sentences.find((t) => t.id === e.target.value)
            if (t) change(st, { blockId: t.block.id, sentenceId: t.id, reviewText: undefined })
          }}
        >
          {sentences.map((s) => (
            <option key={s.id} value={s.id} disabled={!s.text.trim()}>
              {s.text.slice(0, 85) || 'Select a new sentence'}
            </option>
          ))}
        </select>
        {st.reviewText && (
          <button
            className="tk-btn primary"
            disabled={!sentence?.text.trim()}
            onClick={() => change(st, { reviewText: undefined })}
          >
            Confirm link
          </button>
        )}
        <button
          className="tk-link"
          onClick={() => {
            if (confirm('Remove this citation link? The source and highlight will stay in your library.'))
              setState({ stitches: a.stitches.filter((s) => s.id !== st.id) })
          }}
        >
          Unlink
        </button>
      </div>
    )
  }
  return (
    <div className="tk-shade">
      <section className="tk-modal wide writing-desk">
        <header>
          <div className="desk-name">
            <input
              aria-label="Name your project"
              placeholder="Untitled thesis"
              value={a.thesis.title}
              onChange={(e) => setState({ thesis: { ...a.thesis, title: e.target.value } })}
            />
            <SavedIndicator />
          </div>
          {tab === 'Manuscript' && all.length > 0 && (
            <button className="tk-link" onClick={() => read(!reading)}>
              {reading ? 'Edit' : 'Read'}
            </button>
          )}
          <button className="tk-btn" onClick={() => setUI({ overlay: null })}>
            <span className="on-phone">Canvas</span>
            <span className="on-desktop">Close</span>
          </button>
        </header>
        <nav>
          {['Plan', 'Manuscript', 'Evidence', 'Defence'].map((t) => (
            <button
              key={t}
              aria-label={t}
              aria-pressed={tab === t}
              className={'tk-btn ' + (tab === t ? 'primary' : '')}
              onClick={() => {
                select(t)
                search('')
              }}
            >
              {t === 'Manuscript' ? (
                <>
                  <span className="on-phone">Draft</span>
                  <span className="on-desktop">Manuscript</span>
                </>
              ) : (
                t
              )}
            </button>
          ))}
          <button className="tk-btn" onClick={() => setUI({ overlay: null, panel: 'spine' })}>
            <span className="on-phone">Export</span>
            <span className="on-desktop">Spine &amp; export</span>
          </button>
        </nav>
        <div className="tk-scroll" ref={scroll}>
          {tab === 'Plan' ? (
            <Plan
              review={() => {
                select('Evidence')
                search('')
              }}
            />
          ) : (
            <>
              {tab === 'Manuscript' && !reading && a.thesis.nextStep?.trim() && (
                <button className="next-strip" onClick={() => select('Plan')}>
                  <b>Next time</b>
                  <span>{a.thesis.nextStep}</span> →
                </button>
              )}
              {linked.length > 0 && (
                <section>
                  <h3>
                    {linked.length} citation {linked.length === 1 ? 'link' : 'links'} to check
                  </h3>
                  {linked.map(link)}
                </section>
              )}
              {tab === 'Manuscript' && reading ? (
                <article className="read-page">
                  {all.map((b) => (
                    <section key={b.id}>
                      {b.spineIndex === null && <small>Loose note · excluded from export</small>}
                      <h3>{b.kicker}</h3>
                      <p>
                        {b.sentences.map((s) => (
                          <span key={s.id}>
                            {s.text.trimEnd()}
                            {a.stitches
                              .filter((st) => st.sentenceId === s.id)
                              .map((st) => (
                                <button
                                  key={st.id}
                                  className="read-cite"
                                  aria-label={'Show evidence for ' + s.text}
                                  onClick={() => evidence(s.text)}
                                >
                                  {numbers.get(st.id) ?? '↗'}
                                </button>
                              ))}
                            {s.text.slice(s.text.trimEnd().length)}
                          </span>
                        ))}
                      </p>
                    </section>
                  ))}
                </article>
              ) : tab === 'Manuscript' ? (
                <>
                  {all.length === 0 ? (
                    <div className="start-draft">
                      <h3>Begin your manuscript</h3>
                      <p>
                        Add a section to write your first paragraph. You can import papers and arrange them on the
                        canvas at any time.
                      </p>
                    </div>
                  ) : (
                    <p className="on-desktop">
                      Write in reading order. Loose notes are excluded from export. Choose Cite to link a sentence
                      to a source.
                    </p>
                  )}
                  {all.map((b) => (
                    <div className="draft" key={b.id} data-draft={b.id}>
                      {b.spineIndex === null && <small>LOOSE NOTE</small>}
                      <WritingField
                        className="section-title"
                        aria-label="Heading"
                        placeholder="Section heading"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            ;(e.currentTarget.nextElementSibling as HTMLElement)?.focus()
                          }
                        }}
                        value={b.kicker}
                        onChange={(e) => editBlock(b.id, b.sentences.map((t) => t.text).join(''), e.target.value)}
                      />
                      {b.voiceNoteId && <SpokenOrigin noteId={b.voiceNoteId} />}
                      {b.passageId && <Passage block={b} />}
                      <WritingField
                        aria-label="Manuscript text"
                        placeholder="Write your argument…"
                        value={b.sentences.map((t) => t.text).join('')}
                        onChange={(e) => editBlock(b.id, e.target.value, b.kicker)}
                      />
                      <div className="refs">
                        <AddReference block={b} />
                        {a.stitches
                          .filter((x) => x.blockId === b.id)
                          .map((st) => (
                            <button
                              key={st.id}
                              onClick={() => {
                                evidence(b.sentences.find((t) => t.id === st.sentenceId)?.text || '')
                              }}
                              className="tk-link"
                            >
                              {st.type} · {a.sources.find((s) => s.id === st.sourceId)?.authors}
                            </button>
                          ))}
                      </div>
                      {a.sources.length > 0 && b.sentences.some((s) => searchable(s.text)) && (
                        <FindLinks
                          queries={b.sentences
                            .filter((s) => searchable(s.text))
                            .map((s) => ({ key: s.id, text: s.text.trim() }))}
                          from="desk"
                          back={here}
                        />
                      )}
                      <FindPapers
                        queries={b.sentences
                          .filter((s) => searchable(s.text))
                          .map((s) => ({ key: s.id, text: s.text.trim() }))}
                        back={here}
                      />
                    </div>
                  ))}
                  <button className="tk-btn" onClick={() => addSection()}>
                    + Add section
                  </button>
                </>
              ) : (
                <>
                  <p>
                    {total} of {sentences.length} passages have a citation. These links reflect your
                    interpretation. Check the original sources.
                  </p>
                  <input
                    className="tk-search"
                    aria-label="Filter passages"
                    placeholder="Find a passage"
                    value={filter}
                    onChange={(e) => search(e.target.value)}
                  />
                  {filter && (
                    <button className="tk-link" onClick={() => search('')}>
                      Show all passages
                    </button>
                  )}
                  {!sentences.some((s) => s.text.toLowerCase().includes(filter.toLowerCase())) && (
                    <p>
                      {sentences.length
                        ? 'No passages match your search.'
                        : 'Start a section in your manuscript to see your sentences here.'}
                    </p>
                  )}
                  {sentences
                    .filter((s) => s.text.toLowerCase().includes(filter.toLowerCase()))
                    .map((s) => (
                      <article key={s.id} className="passage">
                        <small>{s.block.kicker}</small>
                        <h3>{s.text}</h3>
                        {tab === 'Evidence' ? (
                          <>
                            {!s.links.length && (
                              <>
                                <p>No source linked</p>
                                <AddReference block={s.block} sentenceId={s.id} />
                              </>
                            )}
                            {s.links.filter((st) => !st.reviewText).map(link)}
                            {a.sources.length > 0 && searchable(s.text) && (
                              <FindLinks queries={[{ key: s.id, text: s.text.trim() }]} from="desk" back={here} />
                            )}
                            {searchable(s.text) && (
                              <FindPapers queries={[{ key: s.id, text: s.text.trim() }]} back={here} />
                            )}
                          </>
                        ) : (
                          <details>
                            <summary>
                              {s.links.some((l) => l.type === 'contradicts')
                                ? 'How do you reconcile the conflicting findings?'
                                : !s.links.length
                                  ? 'What evidence or original observation justifies this claim?'
                                  : s.links.length === 1
                                    ? 'How would this conclusion change if you excluded this source?'
                                    : 'How independent are the sources for this claim?'}
                            </summary>
                            <p>
                              Consider the study designs, scope and limitations. Which words in the claim would you
                              qualify?
                            </p>
                            {s.links.map(link)}
                          </details>
                        )}
                      </article>
                    ))}
                </>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  )
}
