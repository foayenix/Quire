import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp, setState, setUI, getState, newId } from '../store'
import type { Highlight, Stitch } from '../model/types'
import { ChevronLeftIcon, StitchGlyph } from '../components/glyphs'
import { ThemeToggle } from '../components/ThemeToggle'
import {addSection,freeSpot} from '../model/work'
import { Judge } from '../links/FindLinks'
import { AwaitingPdf } from '../papers/FindPapers'
import { PassageVoice } from '../voice/VoiceNotes'
import { closeReader } from './openReader'
import { sampleReaderContent, type ReaderContent } from './sampleText'

type Filter = 'all' | 'stitched' | 'notes'

/** The Reader — frame #3a. Contents rail · page sheet · highlights rail. */
export function ReaderView() {
  const app = useApp()
  const source = app.sources.find((s) => s.id === app.ui.readerSourceId)
  const highlights = useMemo(
    () => app.highlights.filter((h) => h.sourceId === source?.id),
    [app.highlights, source],
  )
  const stitchByHighlight = useMemo(() => {
    const m = new Map<string, Stitch>()
    for (const st of app.stitches) if (st.highlightId) m.set(st.highlightId, st)
    return m
  }, [app.stitches])

  const content: ReaderContent | undefined = source ? sampleReaderContent[source.id] : undefined
  const pageRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [activeSection, setActiveSection] = useState(0)
  const [filter, setFilter] = useState<Filter>('all')
  const [popover, setPopover] = useState<{ x: number; y: number; text: string; section: number } | null>(null)
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null)

  // Esc dismisses the selection popover, then leaves the Reader
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (getState().ui.overlay || e.key !== 'Escape') return
      if(popover)setPopover(null)
      else closeReader()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [popover])

  // Opening a paper is reading it, unless there is nothing here to read yet.
  useEffect(() => {
    if (!source) return
    setState({
      sources: getState().sources.map((s) =>
        s.id === source.id
          ? { ...s, unread: s.unread && !s.fileId && !sampleReaderContent[s.id], lastOpenedAt: Date.now() }
          : s,
      ),
    })
  }, [source?.id])

  useEffect(()=>{
    if(app.ui.readerHighlightId)document.querySelector('.source-reader [data-current-passage]')?.scrollIntoView({block:'nearest'})
    // Judging a suggestion means reading it in place, so bring the text itself into view.
    if (app.ui.judging && app.ui.readerHighlightId)
      document.querySelector(`[data-highlight-id="${CSS.escape(app.ui.readerHighlightId)}"]`)?.scrollIntoView({ block: 'center' })
  },[app.ui.readerHighlightId])
  if (!source) return null

  const stitchedCount = highlights.filter((h) => stitchByHighlight.has(h.id)).length

  const sectionCounts = (title: string) => highlights.filter((h) => h.section === title).length

  const filtered = highlights.filter((h) =>
    filter === 'all' ? true : filter === 'stitched' ? stitchByHighlight.has(h.id) : !!h.note,
  )

  const blockLabel = (st: Stitch) => {
    const block = getState().blocks.find((b) => b.id === st.blockId)
    if (!block) return st.type
    const [no, title] = block.kicker.split(' — ')
    return `${st.type} → ${no}${title ? ` ${title}` : ''}`
  }

  const addHighlight = (text: string, sectionIdx: number, note?: string) => {
    const section = content?.sections[sectionIdx]
    const h: Highlight = {
      id: newId('hl'),
      sourceId: source.id,
      page: section?.page ?? 1,
      section: section?.title,
      text,
      note,
    }
    setState({ highlights: [...getState().highlights, h] })
    setUI({ readerHighlightId: h.id })
    return h
  }

  const onPageMouseUp = () => {
    const sel = window.getSelection()
    if (!sel || sel.isCollapsed || !pageRef.current) {
      setPopover(null)
      return
    }
    const text = sel.toString().trim()
    if (!text || text.length < 3) {
      setPopover(null)
      return
    }
    const range = sel.getRangeAt(0)
    const paraEl = (range.startContainer.parentElement as HTMLElement)?.closest('[data-section-idx]')
    if (!paraEl || !pageRef.current.contains(paraEl)) {
      setPopover(null)
      return
    }
    const rect = range.getBoundingClientRect()
    const pageRect = pageRef.current.getBoundingClientRect()
    setPopover({
      x: rect.left + rect.width / 2 - pageRect.left,
      y: rect.bottom - pageRect.top + 10,
      text,
      section: Number(paraEl.getAttribute('data-section-idx')),
    })
  }

  const dismissPopover = () => {
    setPopover(null)
    window.getSelection()?.removeAllRanges()
  }

  return (
    <div
      className="source-reader" data-theme={app.ui.dark ? 'dark' : undefined}
      data-judging={app.ui.judging ? '' : undefined}
      style={{
        position: 'relative',
        height: '100%',
        background: 'var(--field)',
        fontFamily: 'var(--font-sans)',
        overflow: 'hidden',
      }}
    >
      {/* top bar */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 52,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 20px',
          borderBottom: '1px solid var(--border-hairline)',
          background: 'var(--field)',
          zIndex: 3,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            onClick={closeReader}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              background: 'none',
              border: 'none',
              padding: 0,
              font: '400 12.5px var(--font-sans)',
              color: 'var(--ink-secondary)',
            }}
          >
            <ChevronLeftIcon color="var(--ink-secondary)" />
            <span>{app.ui.returnToDesk?app.ui.returnToDesk.tab==='Plan'?'Plan':'Manuscript':app.ui.readerOrigin?'Library':'Canvas'}</span>
          </button>
          <span style={{ width: 1, height: 16, background: 'var(--border)' }} />
          <span style={{ font: '500 15px var(--font-serif)', color: 'var(--ink)' }}>{source.title}</span>
          <span style={{ font: '400 12.5px var(--font-sans)', color: 'var(--ink-secondary)' }}>
            {source.authors} · {source.year}
          </span>
          <span style={{ font: '400 12.5px var(--font-mono)', color: 'var(--ink-secondary)' }}>{source.citationKey}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <span style={{ font: '400 12.5px var(--font-sans)', color: 'var(--ink-secondary)' }}>
            {highlights.length} highlights · {stitchedCount} stitched
          </span>
          <ThemeToggle />
          <button
            onClick={() => setUI({ view: 'canvas', focusObjectId: source.id, readerSourceId: null,returnToDesk:undefined })}
            style={{
              font: '500 12.5px var(--font-sans)',
              color: 'var(--accent)',
              border: '1px solid rgba(var(--accent-rgb),.3)',
              borderRadius: 7,
              padding: '6px 12px',
              background: 'transparent',
            }}
          >
            Show on canvas
          </button>
        </div>
      </div>

      <Judge />

      {/* body */}
      <div style={{ position: 'absolute', top: 52, left: 0, right: 0, bottom: 0, display: 'flex' }}>
        {/* contents rail */}
        <div
          style={{
            flex: 'none',
            width: 230,
            padding: '28px 22px',
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            borderRight: '1px solid var(--border-hairline)',
          }}
        >
          <div
            style={{
              font: '600 12.5px var(--font-sans)',
              letterSpacing: '.14em',
              textTransform: 'uppercase',
              color: 'var(--ink-secondary)',
              marginBottom: 10,
            }}
          >
            Contents
          </div>
          {content ? (
            content.sections.map((sec, i) => {
              const active = i === activeSection
              const n = sectionCounts(sec.title)
              return (
                <button
                  key={sec.title}
                  onClick={() => {
                    document.getElementById(`q-section-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                    setActiveSection(i)
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '7px 10px',
                    borderRadius: 6,
                    background: active ? 'var(--paper)' : 'transparent',
                    border: active ? '1px solid rgba(42,37,30,.1)' : '1px solid transparent',
                    textAlign: 'left',
                  }}
                >
                  <span
                    style={{
                      font: `${active ? 500 : 400} 12.5px var(--font-sans)`,
                      color: active ? 'var(--ink)' : 'var(--ink-secondary)',
                    }}
                  >
                    {sec.title}
                  </span>
                  <span style={{ display: 'flex', gap: 2 }}>
                    {Array.from({ length: Math.min(n, 6) }).map((_, k) => (
                      <span
                        key={k}
                        style={{
                          width: 3,
                          height: 11,
                          borderRadius: 2,
                          background: 'var(--hl-swatch)',
                          border: '1px solid rgba(42,37,30,.12)',
                        }}
                      />
                    ))}
                  </span>
                </button>
              )
            })
          ) : (
            <div style={{ font: '400 12px/1.55 var(--font-sans)', color: 'var(--ink-secondary)' }}>
              No pages attached yet.
            </div>
          )}
          <div style={{ marginTop: 'auto', font: '400 12.5px/1.55 var(--font-sans)', color: 'var(--ink-secondary)' }}>
            Yellow ticks are your highlights, section by section.
          </div>
        </div>

        {/* page */}
        <div
          className="source-page" ref={scrollRef}
          style={{ flex: 1, display: 'flex', justifyContent: 'center', overflowY: 'auto', padding: '0 24px' }}
          onScroll={(e) => {
            if (!content) return
            const top = (e.target as HTMLElement).scrollTop
            let idx = 0
            content.sections.forEach((_, i) => {
              const el = document.getElementById(`q-section-${i}`)
              if (el && el.offsetTop - 140 <= top) idx = i
            })
            setActiveSection(idx)
          }}
        >
          <div
            ref={pageRef}
            onMouseUp={onPageMouseUp}
            style={{
              position: 'relative',
              width: 740,
              flex: 'none',
              alignSelf: 'flex-start',
              marginTop: 30,
              background: 'var(--paper-block)',
              border: '1px solid var(--border)',
              borderRadius: '10px 10px 0 0',
              boxShadow: '0 2px 10px rgba(42,37,30,.06)',
              padding: '58px 68px 40px',
              minHeight: '100%',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                borderBottom: '1px solid var(--border-hairline)',
                paddingBottom: 10,
                marginBottom: 30,
              }}
            >
              <span
                style={{
                  font: '400 12.5px var(--font-sans)',
                  letterSpacing: '.14em',
                  textTransform: 'uppercase',
                  color: 'var(--ink-secondary)',
                }}
              >
                {content?.runningHeader ?? source.publisher ?? source.title}
              </span>
              <span style={{ font: '400 12.5px var(--font-mono)', color: 'var(--ink-secondary)' }}>
                {content?.sections[activeSection]?.page ?? ''}
              </span>
            </div>

            {content ? (
              content.sections.map((sec, i) => (
                <div key={sec.title} id={`q-section-${i}`}>
                  {i > 0 && (
                    <div
                      style={{
                        font: '600 12.5px var(--font-sans)',
                        letterSpacing: '.14em',
                        textTransform: 'uppercase',
                        color: 'var(--ink-secondary)',
                        margin: '34px 0 8px',
                      }}
                    >
                      {sec.title}
                    </div>
                  )}
                  {sec.paras.map((para, j) => (
                    <Paragraph
                      key={j}
                      text={para}
                      sectionIdx={i}
                      highlights={highlights}
                      stitchByHighlight={stitchByHighlight}
                      selectedHighlightId={app.ui.readerHighlightId}
                    />
                  ))}
                </div>
              ))
            ) : (
              <div style={{ font: '400 15px/1.85 var(--font-serif)', color: 'var(--ink-secondary)' }}>
                {source.foundFor && source.unread
                  ? 'No PDF attached. Read the paper before you rely on it. An abstract can leave out what matters.'
                  : 'No PDF attached. You can still cite this reference from your manuscript.'}
                <p>{source.authors} · {source.year}</p><label className="tk-btn">Attach PDF<input hidden type="file" accept=".pdf" onChange={async e=>{
                 const f=e.target.files?.[0];if(!f)return
                 const thesisId=app.thesis.id
                 try{
                  const draft=await (await import('../pdf/parsePdf')).parsePdf(f)
                  const id=newId('file')
                  await (await (await import('../db')).getDB()).put('files',f,id)
                  if(getState().thesis.id===thesisId)setState(s=>({sources:s.sources.map(x=>x.id===source.id?{...x,fileId:id,fileName:f.name,pageCount:draft.pageCount,unread:false}:x)}))
                 }catch{setUI({toast:'Could not attach PDF. Check the file and storage space.'})}
                }}/></label>
                <AwaitingPdf source={source} />
              </div>
            )}

            {popover && (
              <SelectionPopover
                x={popover.x}
                y={popover.y}
                onHighlight={() => {
                  addHighlight(popover.text, popover.section)
                  dismissPopover()
                }}
                onNote={() => {
                  const h = addHighlight(popover.text, popover.section, '')
                  setEditingNoteId(h.id)
                  setFilter('all')
                  dismissPopover()
                }}
                onThread={() => {
                  addHighlight(popover.text, popover.section)
                  setUI({ toast: 'Highlighted. Its chip can be threaded from the canvas — or placed there first.' })
                  dismissPopover()
                }}
              />
            )}
          </div>
        </div>

        {/* highlights rail */}
        <div
          style={{
            flex: 'none',
            width: 370,
            padding: '28px 26px',
            borderLeft: '1px solid var(--border-hairline)',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            overflowY: 'auto',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <span
              style={{
                font: '600 12.5px var(--font-sans)',
                letterSpacing: '.14em',
                textTransform: 'uppercase',
                color: 'var(--ink-secondary)',
              }}
            >
              Highlights · {highlights.length}
            </span>
            <div style={{ display: 'flex', gap: 12 }}>
              {(['all', 'stitched', 'notes'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  style={{
                    font: `${filter === f ? 500 : 400} 12.5px var(--font-sans)`,
                    color: filter === f ? 'var(--ink)' : 'var(--ink-secondary)',
                    borderBottom: filter === f ? '1.5px solid var(--accent)' : '1.5px solid transparent',
                    paddingBottom: 2,
                    background: 'none',
                    border: 'none',
                    borderRadius: 0,
                    textTransform: 'capitalize',
                  }}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <PassageVoice sourceId={source.id} page={content?.sections[activeSection]?.page} />
          {filtered.map((h) => (
            <HighlightChip
              key={h.id}
              highlight={h}
              stitch={stitchByHighlight.get(h.id)}
              selected={app.ui.readerHighlightId === h.id}
              blockLabel={blockLabel}
              editingNote={editingNoteId === h.id}
              onEditNoteDone={() => setEditingNoteId(null)}
              onSelect={() => setUI({ readerHighlightId: h.id })}
            />
          ))}

          <div style={{ font: '400 12.5px/1.55 var(--font-sans)', color: 'var(--ink-secondary)', marginTop: 'auto' }}>
            Choose Cite in your manuscript to link a passage to a sentence.
          </div>
        </div>
      </div>

      {/* page indicator */}
      {content && (
        <div className="page-number"
          style={{
            position: 'absolute',
            bottom: 20,
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'var(--paper)',
            border: '1px solid var(--border)',
            borderRadius: 99,
            padding: '6px 16px',
            font: '400 12.5px var(--font-mono)',
            color: 'var(--ink-secondary)',
            boxShadow: '0 2px 8px rgba(42,37,30,.08)',
            zIndex: 3,
          }}
        >
          p. {content.sections[activeSection].page} ·{' '}
          {content.sections[activeSection].page - content.startPage + 1} of {content.pageCount}
        </div>
      )}
    </div>
  )
}

/** One page paragraph with in-text highlight marks (substring anchoring). */
function Paragraph({
  text,
  sectionIdx,
  highlights,
  stitchByHighlight,
  selectedHighlightId,
}: {
  text: string
  sectionIdx: number
  highlights: Highlight[]
  stitchByHighlight: Map<string, Stitch>
  selectedHighlightId: string | null
}) {
  const marks: Array<{ start: number; end: number; h: Highlight }> = []
  for (const h of highlights) {
    const idx = text.indexOf(h.text)
    if (idx >= 0 && !marks.some((m) => idx < m.end && idx + h.text.length > m.start)) {
      marks.push({ start: idx, end: idx + h.text.length, h })
    }
  }
  marks.sort((a, b) => a.start - b.start)

  const parts: React.ReactNode[] = []
  let cursor = 0
  for (const m of marks) {
    if (m.start > cursor) parts.push(text.slice(cursor, m.start))
    const stitch = stitchByHighlight.get(m.h.id)
    const block = stitch ? getState().blocks.find((b) => b.id === stitch.blockId) : undefined
    const isSelected = selectedHighlightId === m.h.id
    parts.push(
      <span key={m.h.id}>
        <span
          data-highlight-id={m.h.id}
          onClick={() => setUI({ readerHighlightId: m.h.id })}
          style={{
            background: 'var(--hl-text)',
            padding: '1px 0',
            cursor: 'pointer',
            ...(stitch ? { borderBottom: '1.5px solid rgba(var(--accent-rgb),.55)' } : undefined),
            ...(isSelected ? { outline: '1.5px solid rgba(var(--accent-rgb),.45)', outlineOffset: 1 } : undefined),
          }}
        >
          {text.slice(m.start, m.end)}
        </span>
        {block && (
          <span
            style={{
              font: '500 9.5px var(--font-sans)',
              color: 'var(--accent)',
              border: '1px solid rgba(var(--accent-rgb),.35)',
              borderRadius: 99,
              padding: '1px 7px',
              marginLeft: 5,
              verticalAlign: 2,
              whiteSpace: 'nowrap',
            }}
          >
            {block.kicker.split(' — ')[0]}
          </span>
        )}
      </span>,
    )
    cursor = m.end
  }
  if (cursor < text.length) parts.push(text.slice(cursor))

  return (
    <div
      data-section-idx={sectionIdx}
      style={{
        font: '400 16px/1.85 var(--font-serif)',
        color: 'var(--ink-prose)',
        textWrap: 'pretty',
        marginTop: 22,
      }}
    >
      {parts}
    </div>
  )
}

/** Selection popover — Highlight / Note / Thread pill row. */
function SelectionPopover({
  x,
  y,
  onHighlight,
  onNote,
  onThread,
}: {
  x: number
  y: number
  onHighlight: () => void
  onNote: () => void
  onThread: () => void
}) {
  const seg = (label: React.ReactNode, onClick: () => void, style?: React.CSSProperties) => (
    <button
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        font: '400 12.5px var(--font-sans)',
        color: 'var(--ink-secondary)',
        padding: '4px 11px',
        background: 'transparent',
        border: 'none',
        borderRadius: 99,
        whiteSpace: 'nowrap',
        ...style,
      }}
    >
      {label}
    </button>
  )
  return (
    <div
      style={{
        position: 'absolute',
        left: Math.max(10, x - 120),
        top: y,
        display: 'flex',
        alignItems: 'center',
        gap: 2,
        background: 'var(--paper)',
        border: '1px solid rgba(42,37,30,.15)',
        borderRadius: 99,
        padding: 3,
        boxShadow: '0 3px 10px rgba(42,37,30,.14)',
        zIndex: 2,
      }}
    >
      {seg(
        <>
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: 2,
              background: 'var(--hl-swatch)',
              border: '1px solid rgba(42,37,30,.2)',
            }}
          />
          Highlight
        </>,
        onHighlight,
        { font: '500 12.5px var(--font-sans)', color: 'var(--ink)', background: 'rgba(242,225,156,.6)' },
      )}
      {seg('Note', onNote)}
      {seg(
        <>
          <StitchGlyph size={12} color="var(--accent)" />
          Thread
        </>,
        onThread,
      )}
    </div>
  )
}

/** A highlight chip in the rail — stitched vs. unstitched, optional note. */
function HighlightChip({
  highlight,
  stitch,
  selected,
  blockLabel,
  editingNote,
  onEditNoteDone,
  onSelect,
}: {
  highlight: Highlight
  stitch?: Stitch
  selected: boolean
  blockLabel: (st: Stitch) => string
  editingNote: boolean
  onEditNoteDone: () => void
  onSelect: () => void
}) {
  const quoted = `“…${highlight.text.replace(/^…+|…+$/g, '')}…”`
  return (
    <div
      data-current-passage={selected||undefined}
      onClick={onSelect}
      style={{
        background: 'var(--paper)',
        border: selected ? '1.5px solid var(--accent)' : '1px solid var(--border)',
        borderRadius: 8,
        padding: selected ? '10.5px 12.5px' : '11px 13px',
        boxShadow: selected ? '0 0 0 3px rgba(var(--accent-rgb),.12)' : 'none',
        cursor: 'pointer',
        flex: 'none',
      }}
    >
      <div style={{ font: 'italic 400 15px/1.5 var(--font-serif)', color: 'var(--quote-ink)' }}>{quoted}</div>
      {(highlight.note || editingNote) && (
        <div
          style={{
            marginTop: 8,
            borderTop: '1px dashed var(--border)',
            paddingTop: 8,
          }}
        >
          {editingNote ? (
            <textarea
              autoFocus
              defaultValue={highlight.note}
              placeholder="A note to your future self…"
              onClick={(e) => e.stopPropagation()}
              onBlur={(e) => {
                const note = e.target.value.trim()
                setState({
                  highlights: getState().highlights.map((h) =>
                    h.id === highlight.id ? { ...h, note: note || undefined } : h,
                  ),
                })
                onEditNoteDone()
              }}
              style={{
                width: '100%',
                minHeight: 40,
                font: '400 12.5px/1.55 var(--font-sans)',
                color: 'var(--ink-secondary)',
                border: 'none',
                background: 'transparent',
                resize: 'vertical',
                outline: 'none',
                padding: 0,
              }}
            />
          ) : (
            <div style={{ font: '400 12.5px/1.55 var(--font-sans)', color: 'var(--ink-secondary)' }}>
              {highlight.note}
            </div>
          )}
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
        <span style={{ font: '400 12.5px var(--font-sans)', color: 'var(--ink-secondary)' }}>
          p. {highlight.page}
          {highlight.note ? ' · note' : ''}
        </span>
        {stitch ? (
          <span
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 5,
              font: '500 12.5px var(--font-sans)',
              color: 'var(--accent)',
            }}
          >
            <StitchGlyph size={12} color="var(--accent)" />
            {blockLabel(stitch)}
          </span>
        ) : selected ? (
          <button
            onClick={(e) => {
              e.stopPropagation()
              const s = getState()
              const src = s.sources.find((x) => x.id === highlight.sourceId)
              const existing=s.quoteCards.find(x=>x.highlightId===highlight.id)
              const id=existing?.id||newId('qc')
              if(!existing)
              setState({
                quoteCards: [
                  ...s.quoteCards,
                  {
                    id,
                    highlightId: highlight.id,
                    position:freeSpot(s,{ x: (src?.position.x ?? 0) + 230, y: (src?.position.y ?? 0) + 30 },230,150),
                  },
                ],
              })
              setUI({ view: 'canvas', readerSourceId: null, readerHighlightId:null, readerOrigin:undefined, returnToDesk:undefined,focusObjectId:id })
            }}
            style={{
              font: '500 12.5px var(--font-sans)',
              color: 'var(--accent)',
              background: 'none',
              border: 'none',
              padding: 0,
            }}
          >
            Place on canvas →
          </button>
        ) : (
          <span style={{ font: '400 12.5px var(--font-sans)', color: 'var(--ink-secondary)' }}>not stitched</span>
        )}
      </div>
      {selected&&<PassageVoice sourceId={highlight.sourceId} page={highlight.page} highlightId={highlight.id}/>}
      {selected&&<button className="tk-btn" style={{marginTop:10}} onClick={e=>{e.stopPropagation();addSection(highlight.id)}}>Write from passage</button>}
    </div>
  )
}
