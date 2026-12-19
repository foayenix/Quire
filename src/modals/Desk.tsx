import { useState } from 'react'
import { setState, setUI, useApp, newId } from '../store'
import { spineBlocks } from '../model/derive'
import { editBlock } from '../model/edit'
import { openReader } from '../reader/openReader'
import type { Stitch } from '../model/types'

export function Desk() {
  const a = useApp()
  const [tab, select] = useState('Manuscript'),
    [filter, search] = useState('')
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
            setUI({ overlay: null })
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
      <section className="tk-modal wide" role="dialog" aria-label="Writing desk">
        <header>
          <div>
            <small>{a.thesis.title || 'UNTITLED THESIS'}</small>
            <h2>{tab}</h2>
          </div>
          <button className="tk-btn" onClick={() => setUI({ overlay: null })}>
            Close
          </button>
        </header>
        <nav>
          {['Manuscript', 'Evidence', 'Defence'].map((t) => (
            <button key={t} className={'tk-btn ' + (tab === t ? 'primary' : '')} onClick={() => select(t)}>
              {t}
            </button>
          ))}
          <button className="tk-btn" onClick={() => setUI({ overlay: null, panel: 'spine' })}>
            Spine &amp; export
          </button>
        </nav>
        <div className="tk-scroll">
          {linked.length > 0 && (
            <section>
              <h3>{linked.length} citation links to check</h3>
              {linked.map(link)}
            </section>
          )}
          {tab === 'Manuscript' ? (
            <>
              <p>
                Write in reading order. Loose notes are listed last and excluded from export. Use @ in the canvas
                editor to add references.
              </p>
              {all.map((b) => (
                <div className="draft" key={b.id}>
                  {b.spineIndex === null && <small>LOOSE NOTE</small>}
                  <input
                    aria-label="Heading"
                    value={b.kicker}
                    onChange={(e) => editBlock(b.id, b.sentences.map((t) => t.text).join(''), e.target.value)}
                  />
                  <textarea
                    aria-label="Manuscript text"
                    rows={Math.max(3, Math.ceil(b.sentences.reduce((n, t) => n + t.text.length, 0) / 68))}
                    placeholder="Write your argument…"
                    value={b.sentences.map((t) => t.text).join('')}
                    onChange={(e) => editBlock(b.id, e.target.value, b.kicker)}
                  />
                  <div className="refs">
                    {a.stitches
                      .filter((x) => x.blockId === b.id)
                      .map((st) => (
                        <button
                          key={st.id}
                          onClick={() => {
                            select('Evidence')
                            search(b.sentences.find((t) => t.id === st.sentenceId)?.text || '')
                          }}
                          className="tk-link"
                        >
                          {st.type} · {a.sources.find((s) => s.id === st.sourceId)?.authors}
                        </button>
                      ))}
                  </div>
                </div>
              ))}
              <button
                className="tk-btn"
                onClick={() =>
                  setState({
                    blocks: [
                      ...a.blocks,
                      {
                        id: newId('blk'),
                        kicker: 'Section ' + (all.length + 1),
                        width: 320,
                        position: { x: 330, y: 150 + 210 * all.length },
                        sentences: [{ text: '', id: newId('sent') }],
                        spineIndex: 1 + Math.max(-1, ...a.blocks.map((b) => b.spineIndex ?? -1)),
                      },
                    ],
                  })
                }
              >
                + Add section
              </button>
            </>
          ) : (
            <>
              <p>
                {total} of {sentences.length} passages have a citation. These links reflect your interpretation.
                Check the original sources.
              </p>
              <input
                className="tk-search"
                aria-label="Filter passages"
                placeholder="Find a passage"
                value={filter}
                onChange={(e) => search(e.target.value)}
              />
              {sentences
                .filter((s) => s.text.toLowerCase().includes(filter.toLowerCase()))
                .map((s) => (
                  <article key={s.id} className="passage">
                    <small>{s.block.kicker}</small>
                    <h3>{s.text}</h3>
                    {tab === 'Evidence' ? (
                      <>
                        {!s.links.length && <p>No source linked</p>}
                        {s.links.filter((st) => !st.reviewText).map(link)}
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
        </div>
      </section>
    </div>
  )
}
