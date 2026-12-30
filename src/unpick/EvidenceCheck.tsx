import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { getDB } from '../db'
import type { Sentence, Source, Stitch } from '../model/types'
import { getState, newId, setState, useApp } from '../store'
import { closest, findPassages, identityHint, passages, validCheck } from './evidence'
import { readPages } from './pdf'
import './evidence.css'

type Props = { stitch: Stitch; source: Source; sentence: Sentence }
type PageCache = RefObject<{ fileId: string; pages: string[] } | null>
type View = 'Suggestions' | 'Search PDF' | 'Highlights'
const choices = { supports: 'Supports', contradicts: 'Contradicts', insufficient: 'Insufficient' }

export function EvidenceCheck(props: Props) {
  const { thesis } = useApp()
  const { stitch, source, sentence } = props
  const cache = useRef<PageCache['current']>(null)
  // A new target must never inherit a pending file, search result or decision.
  const key = JSON.stringify([
    thesis.id,
    stitch.id,
    source.id,
    source.fileId,
    source.title,
    source.doi,
    source.authors,
    source.year,
    sentence.id,
    sentence.text,
  ])
  return <Comparison key={key} cache={cache} {...props} />
}

function Comparison({ stitch, source, sentence, cache }: Props & { cache: PageCache }) {
  const { thesis, highlights, ui } = useApp()
  const notes = useMemo(() => {
    const list = highlights.filter((h) => h.sourceId === source.id)
    const selected = list.find((h) => h.id === stitch.highlightId)
    return selected ? [selected, ...list.filter((h) => h !== selected)] : list
  }, [source.id, highlights, stitch.highlightId])
  const checked = validCheck(stitch, sentence, notes[0]) ? stitch.check : undefined
  const [view, show] = useState<View>(stitch.highlightId || !source.fileId ? 'Highlights' : 'Suggestions')
  const [pages, setPages] = useState<string[]>(() =>
    cache.current?.fileId === source.fileId ? (cache.current?.pages ?? []) : [],
  )
  const [draft, setDraft] = useState<{ file: File; pages: string[] }>()
  const [query, search] = useState('')
  const [page, jump] = useState('')
  const [index, go] = useState(0)
  const [busy, status] = useState('')
  const [error, fail] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const mounted = useRef(false)
  const canReplace = !!source.reference && source.id !== thesis.unpick?.sourceId && !notes.length

  function current() {
    const state = getState()
    const live = state.sources.find((s) => s.id === source.id)
    return (
      mounted.current &&
      state.thesis.id === thesis.id &&
      live &&
      live.fileId === source.fileId &&
      live.title === source.title &&
      live.doi === source.doi &&
      live.authors === source.authors &&
      live.year === source.year &&
      state.stitches.some(
        (s) => s.id === stitch.id && s.sourceId === source.id && s.sentenceId === sentence.id,
      ) &&
      state.blocks
        .find((b) => b.id === stitch.blockId)
        ?.sentences.some((s) => s.id === sentence.id && s.text === sentence.text)
    )
  }

  function canAttach() {
    return (
      current() &&
      (!source.fileId || (canReplace && !getState().highlights.some((h) => h.sourceId === source.id)))
    )
  }

  useEffect(() => {
    mounted.current = true
    let cancelled = false
    async function load(id: string) {
      status('Opening reference PDF…')
      const blob = await (await getDB()).get('files', id)
      if (!blob) throw Error('Missing PDF')
      if (cancelled) return
      const pages = await readPages(blob, (i, total) => {
        if (cancelled) throw Error('Cancelled')
        status(`Reading page ${i} of ${total}…`)
      })
      if (!cancelled) {
        cache.current = { fileId: id, pages }
        setPages(pages)
      }
    }
    if (source.fileId && source.fileId !== cache.current?.fileId)
      void load(source.fileId)
        .catch(() => {
          if (!cancelled) fail('Could not open the reference PDF. Check the original in your Library.')
        })
        .finally(() => {
          if (!cancelled) status('')
        })
    return () => {
      mounted.current = false
      cancelled = true
    }
  }, [source.fileId, cache])

  async function preview(file: File) {
    status('Reading reference…')
    fail('')
    try {
      const pages = await readPages(file, (i, total) => {
        if (!mounted.current) throw Error('Cancelled')
        status(`Reading page ${i} of ${total}…`)
      })
      if (!current()) return
      if (!pages.some((p) => p.trim()))
        fail('This PDF has no readable text. Choose a text PDF or an OCR copy.')
      else setDraft({ file, pages })
    } catch (e) {
      if (current())
        fail(
          e instanceof Error && /^(Choose a PDF|Split this PDF|This PDF contains)/.test(e.message)
            ? e.message
            : 'Cannot read this file. Choose a searchable, unlocked PDF.',
        )
    } finally {
      if (current()) status('')
    }
  }

  async function attach() {
    if (!draft || !canAttach() || busy) return
    status('Saving reference…')
    fail('')
    try {
      const id = newId('file')
      const db = await getDB()
      if (!canAttach()) return
      await db.add('files', draft.file, id)
      if (!canAttach()) {
        await db.delete('files', id)
        return
      }
      cache.current = { fileId: id, pages: draft.pages }
      setState((s) => ({
        sources: s.sources.map((x) =>
          x.id === source.id
            ? { ...x, fileId: id, fileName: draft.file.name, pageCount: draft.pages.length, lastPage: 1 }
            : x,
        ),
      }))
    } catch {
      if (current()) fail('Could not store this PDF. Check available space and try again.')
    } finally {
      if (current()) status('')
    }
  }

  const all = useMemo(() => passages(pages), [pages])
  const suggestions = useMemo(() => closest(all, sentence.text), [all, sentence.text])
  const results = useMemo(() => {
    if (view === 'Highlights') return notes
    if (view === 'Suggestions') return suggestions
    return findPassages(all, query, page ? Number(page) : undefined)
  }, [all, view, notes, suggestions, query, page])
  const item = results[index]
  const saved = item && notes.find((h) => h.page === item.page && h.text === item.text)

  function decide(verdict?: keyof typeof choices) {
    if (!current() || (verdict && !item)) return
    const h = verdict
      ? (saved ?? { id: newId('hl'), sourceId: source.id, page: item.page, text: item.text })
      : undefined
    setState((state) => ({
      highlights: h && !saved ? [...state.highlights, h] : state.highlights,
      stitches: state.stitches.map((st): Stitch =>
        st.id !== stitch.id
          ? st
          : {
              ...st,
              type: !verdict || verdict === 'insufficient' ? 'cites' : verdict,
              highlightId: h?.id ?? st.highlightId,
              check: verdict
                ? { verdict, text: sentence.text, passage: item.text, checkedAt: Date.now() }
                : undefined,
            },
      ),
    }))
    show('Highlights')
    go(0)
  }

  return (
    <section className="tk-evidence" aria-label="Evidence check">
      <div className="te-row">
        <strong>Evidence check</strong>
        {checked && (
          <button type="button" className="tk-link" onClick={() => decide()}>
            Clear check
          </button>
        )}
      </div>
      {checked && (
        <div role="status" className="te-verdict">
          Your assessment · {choices[checked.verdict]} · PDF p. {notes[0].page}
        </div>
      )}
      {source.fileId && (
        <span className="te-meta">
          {source.fileName} · {source.pageCount ?? pages.length} pages
        </span>
      )}
      {(!source.fileId || canReplace) && !draft && (
        <>
          {!source.fileId && (
            <span>Compare this sentence with the cited paper. The PDF stays on this device.</span>
          )}
          <input
            hidden
            type="file"
            ref={input}
            aria-label="Reference PDF"
            accept="application/pdf,.pdf"
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file && !busy) void preview(file)
            }}
          />
          <button
            type="button"
            className={source.fileId ? 'tk-link' : 'tk-btn'}
            disabled={!!busy}
            onClick={() => input.current?.click()}
          >
            {source.fileId ? 'Change reference PDF' : 'Choose reference PDF'}
          </button>
        </>
      )}
      {draft && (
        <>
          <strong>{draft.file.name}</strong>
          <span>{identityHint(source, draft.pages[0])}</span>
          <blockquote>{draft.pages[0].trim().slice(0, 350) || 'No text on the first page.'}</blockquote>
          <div className="te-row">
            <button type="button" className="tk-btn primary" disabled={!!busy} onClick={attach}>
              {source.fileId ? 'Replace reference PDF' : 'Attach this PDF'}
            </button>
            <button
              type="button"
              className="tk-link"
              disabled={!!busy}
              onClick={() => {
                setDraft(undefined)
                fail('')
              }}
            >
              Cancel
            </button>
          </div>
        </>
      )}
      {busy && <span role="status">{busy}</span>}
      {error && <span role="alert">{error}</span>}
      {ui.saveFailed && <span role="alert">Changes are not saved. Check available storage.</span>}
      {pages.length > 0 && !all.length && <span>No searchable text. Try an OCR copy.</span>}
      {!draft && !busy && (all.length > 0 || notes.length > 0) && (
        <>
          <div className="te-row" role="group" aria-label="Choose a passage">
            {(['Suggestions', 'Search PDF', 'Highlights'] as const).map(
              (v) =>
                (v === 'Highlights' ? notes.length : all.length) > 0 && (
                  <button
                    type="button"
                    className="tk-link"
                    key={v}
                    aria-pressed={view === v}
                    onClick={() => {
                      show(v)
                      go(0)
                    }}
                  >
                    {v}
                  </button>
                ),
            )}
          </div>
          {view === 'Search PDF' && (
            <div className="te-search">
              <input
                type="search"
                aria-label="Find phrase in reference"
                placeholder="Find a phrase"
                value={query}
                onChange={(e) => {
                  search(e.target.value)
                  go(0)
                }}
              />
              <input
                type="number"
                aria-label="PDF page"
                min="1"
                max={pages.length}
                placeholder="Page"
                value={page}
                onChange={(e) => {
                  jump(e.target.value)
                  go(0)
                }}
              />
            </div>
          )}
          {view === 'Suggestions' && (
            <span className="te-meta">
              Shared words suggest where to look. Read the passage before deciding.
            </span>
          )}
          {item ? (
            <>
              <div className="te-row">
                <span aria-live="polite">
                  PDF p. {item.page} · {index + 1} of {results.length}
                </span>
                {results.length > 1 && (
                  <>
                    <button
                      type="button"
                      className="tk-link"
                      onClick={() => go((index + results.length - 1) % results.length)}
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      className="tk-link"
                      onClick={() => go((index + 1) % results.length)}
                    >
                      Next
                    </button>
                  </>
                )}
              </div>
              <blockquote>{item.text}</blockquote>
              <span className="te-meta">
                Your decision links this passage to the sentence and saves a highlight.
              </span>
              <div className="te-row" role="group" aria-label="Assess this passage">
                {(Object.keys(choices) as (keyof typeof choices)[]).map((v) => (
                  <button
                    type="button"
                    className="tk-btn"
                    key={v}
                    aria-pressed={checked?.verdict === v && stitch.highlightId === saved?.id}
                    onClick={() => decide(v)}
                  >
                    {choices[v]}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <span role="status">
              {view === 'Suggestions' ? 'No shared wording. Try Search PDF.' : 'No matching passage.'}
            </span>
          )}
        </>
      )}
    </section>
  )
}
