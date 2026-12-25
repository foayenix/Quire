import { useEffect, useRef, useState } from 'react'
import { getDocument, TextLayer, type PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { getDB } from '../db'
import { freeSpot, addSection } from '../model/work'
import { getState, useApp, setState, setUI, newId } from '../store'
import { closeReader } from './openReader'
import type { Source, Highlight } from '../model/types'
import { PassageVoice } from '../voice/VoiceNotes'
import '../pdf/parsePdf'
import { Judge } from '../links/FindLinks'
import { locate } from '../links/locate'

export function PdfReader({ source }: { source: Source }) {
  const a = useApp(),
    selected = a.ui.readerHighlightId
  const notes = a.highlights.filter((h) => h.sourceId === source.id)
  const [page, go] = useState(
    a.ui.judging?.item.page || notes.find((h) => h.id === selected)?.page || source.lastPage || 1,
  )
  const judging = a.ui.judging?.item
  const [found, mark] = useState<number[][]>()
  const [pdf, load] = useState<PDFDocumentProxy>(),
    [error, fail] = useState('')
  const [selection, pick] = useState<Pick<Highlight, 'text' | 'rects'>>(),
    [zoom, scale] = useState(1)
  const [scan, scanned] = useState(false)
  const sheet = useRef<HTMLDivElement>(null),
    container = useRef<HTMLDivElement>(null)
  const [width, resize] = useState(700)
  useEffect(() => {
    if (!selected) return
    const h = getState().highlights.find((x) => x.sourceId === source.id && x.id === selected)
    if (h) go(h.page)
    document.querySelector('.pdf-reader aside')?.scrollTo(0, 0)
  }, [selected, source.id])
  useEffect(() => {
    let stopped = false,
      task: ReturnType<typeof getDocument> | undefined
    async function open() {
      const blob = await (await getDB()).get('files', source.fileId!)
      if (!blob) throw Error('Missing PDF')
      const data = await blob.arrayBuffer()
      if (stopped) return
      task = getDocument({ data })
      const document = await task.promise
      if (!stopped) {
        go((current) => Math.min(current, document.numPages))
        load(document)
      }
    }
    open().catch(() => {
      if (!stopped) fail('Could not read the stored PDF. Try restoring a verified backup.')
    })
    const obs = new ResizeObserver(([entry]) => resize(Math.min(850, Math.max(250, entry.contentRect.width - 30))))
    obs.observe(container.current!)
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !getState().ui.overlay) closeReader()
    }
    window.addEventListener('keydown', escape)
    setState((s) => ({
      sources: s.sources.map((x) => (x.id === source.id ? { ...x, unread: false, lastOpenedAt: Date.now() } : x)),
    }))
    return () => {
      stopped = true
      obs.disconnect()
      window.removeEventListener('keydown', escape)
      void task?.destroy()
    }
  }, [source.fileId, source.id])
  useEffect(() => {
    if (!pdf || !sheet.current) return
    if (page <= pdf.numPages)
      setState((s) => ({
        sources: s.sources.map((x) => (x.id === source.id && x.lastPage !== page ? { ...x, lastPage: page } : x)),
      }))
    const root = sheet.current
    let stopped = false,
      cancel: () => void = () => {}
    root.replaceChildren()
    pick(undefined)
    fail('')
    scanned(false)
    container.current?.scrollTo(0, 0)
    async function draw(doc: PDFDocumentProxy) {
      const item = await doc.getPage(page)
      if (stopped) return
      const ratio = (width * zoom) / item.getViewport({ scale: 1 }).width
      const viewport = item.getViewport({ scale: ratio })
      const dpr = Math.min(
        2,
        window.devicePixelRatio || 1,
        Math.sqrt(12000000 / (viewport.width * viewport.height)),
      )
      const canvas = document.createElement('canvas'),
        layer = document.createElement('div')
      canvas.width = Math.ceil(viewport.width * dpr)
      canvas.height = Math.ceil(viewport.height * dpr)
      canvas.style.width = '100%'
      canvas.style.display = 'block'
      layer.className = 'textLayer'
      layer.style.setProperty('--total-scale-factor', String(ratio))
      layer.style.setProperty('--scale-round-x', '1px')
      layer.style.setProperty('--scale-round-y', '1px')
      root.append(canvas, layer)
      const paint = item.render({ canvas, viewport, transform: [dpr, 0, 0, dpr, 0, 0] })
      const text = new TextLayer({ textContentSource: item.streamTextContent(), container: layer, viewport })
      cancel = () => {
        paint.cancel()
        text.cancel()
      }
      await Promise.all([paint.promise, text.render()])
      if (!stopped) {
        scanned(!layer.textContent?.trim())
        const { judging, readerHighlightId } = getState().ui
        const h = getState().highlights.find((x) => x.id === readerHighlightId && x.page === page)
        const suggested = judging?.item.page === page ? locate(layer, judging.item.text) : undefined
        if (suggested) mark(suggested)
        const rect = h?.rects?.[0] ?? suggested?.[0]
        if (rect && container.current) {
          container.current.scrollTop = Math.max(0, rect[1] * viewport.height - container.current.clientHeight / 3)
          container.current.scrollLeft = Math.max(0, rect[0] * viewport.width - 38)
        }
      }
    }
    void draw(pdf).catch(() => {
      if (!stopped) fail('This page could not be displayed.')
    })
    return () => {
      stopped = true
      cancel()
    }
  }, [pdf, page, width, zoom])
  function select() {
    const sel = window.getSelection(),
      node = sheet.current
    if (
      !sel ||
      !node ||
      !sel.rangeCount ||
      !node.contains(sel.anchorNode) ||
      !node.contains(sel.focusNode) ||
      !sel.toString().trim()
    )
      return
    const r = node.getBoundingClientRect()
    const rects = Array.from(sel.getRangeAt(0).getClientRects())
      .filter((x) => x.width > 1 && x.height > 1)
      .map((x) => [(x.x - r.x) / r.width, (x.y - r.y) / r.height, x.width / r.width, x.height / r.height])
    pick({ text: sel.toString().trim(), rects })
  }
  function highlight() {
    if (!selection) return
    const existing = notes.find(
      (h) =>
        h.page === page &&
        h.text === selection.text &&
        Math.abs((h.rects?.[0]?.[1] ?? -1) - (selection.rects?.[0]?.[1] ?? 0)) < 0.002,
    )
    if (existing) {
      setUI({ readerHighlightId: existing.id, toast: 'This passage is already highlighted.' })
      pick(undefined)
      window.getSelection()?.removeAllRanges()
      return
    }
    const id = newId('hl')
    setState((s) => ({ highlights: [...s.highlights, { ...selection, id, page, sourceId: source.id }] }))
    setUI({ readerHighlightId: id })
    pick(undefined)
    window.getSelection()?.removeAllRanges()
  }
  return (
    <section className="pdf-reader" data-judging={judging ? '' : undefined}>
      <header>
        <button className="tk-btn" onClick={closeReader}>
          {a.ui.returnToDesk
            ? a.ui.returnToDesk.tab === 'Plan'
              ? '← Plan'
              : '← Manuscript'
            : a.ui.readerOrigin
              ? '← Library'
              : '← Canvas'}
        </button>
        <strong>{source.title}</strong>
        <div>
          <button className="tk-btn" aria-label="Previous page" disabled={page <= 1} onClick={() => go(page - 1)}>
            ‹
          </button>
          <select aria-label="Page" value={page} onChange={(e) => go(+e.target.value)}>
            {Array.from({ length: pdf?.numPages || 1 }, (_, i) => (
              <option key={i} value={i + 1}>
                {i + 1} / {pdf?.numPages || 1}
              </option>
            ))}
          </select>
          <button
            className="tk-btn"
            aria-label="Next page"
            disabled={!pdf || page >= pdf.numPages}
            onClick={() => go(page + 1)}
          >
            ›
          </button>
          <select aria-label="Zoom" value={zoom} onChange={(e) => scale(+e.target.value)}>
            {[1, 1.25, 1.5, 2].map((v) => (
              <option key={v} value={v}>
                {v === 1 ? 'Fit' : v * 100 + '%'}
              </option>
            ))}
          </select>
          <button className="tk-btn primary" disabled={!selection} onClick={highlight}>
            Highlight
          </button>
        </div>
      </header>
      <main ref={container}>
        {error || (!pdf ? 'Opening PDF…' : scan ? 'Image-only page. Selectable text requires OCR.' : '')}
        <div style={{ position: 'relative', width: width * zoom, margin: '0 auto' }}>
          <div ref={sheet} onMouseUp={select} onTouchEnd={() => setTimeout(select, 120)} onKeyUp={select} />
          {notes
            .filter((h) => h.page === page)
            .map((h) =>
              h.rects?.map(([x, y, w, b], i) => (
                <i
                  key={h.id + i}
                  style={{
                    pointerEvents: 'none',
                    position: 'absolute',
                    left: x * 100 + '%',
                    top: y * 100 + '%',
                    width: w * 100 + '%',
                    height: b * 100 + '%',
                    background: selected === h.id ? '#fbbe3690' : '#ffdc5866',
                    mixBlendMode: 'multiply',
                  }}
                />
              )),
            )}
          {judging?.page === page &&
            found?.map(([x, y, w, h], i) => (
              <i
                key={i}
                className="suggested-mark"
                style={{ left: x * 100 + '%', top: y * 100 + '%', width: w * 100 + '%', height: h * 100 + '%' }}
              />
            ))}
        </div>
      </main>
      <aside>
        <small>HIGHLIGHTS · {notes.length}</small>
        <p>Select text and choose Highlight. Write alongside a passage, then choose which sentence to cite.</p>
        <PassageVoice sourceId={source.id} page={page} />
        {[...notes]
          .sort((x, y) => Number(y.id === selected) - Number(x.id === selected))
          .map((h) => (
            <article key={h.id} className={selected === h.id ? 'chosen-note' : ''}>
              <button
                onClick={() => {
                  go(h.page)
                  setUI({ readerHighlightId: h.id })
                  const rect = h.rects?.[0]
                  if (h.page === page && rect && container.current && sheet.current) {
                    container.current.scrollTop = Math.max(
                      0,
                      rect[1] * sheet.current.clientHeight - container.current.clientHeight / 3,
                    )
                    container.current.scrollLeft = Math.max(0, rect[0] * sheet.current.clientWidth - 38)
                  }
                }}
              >
                p. {h.page} · {h.text}
              </button>
              <textarea
                placeholder="Add a note"
                aria-label={'Note on page ' + h.page}
                value={h.note || ''}
                onChange={(e) =>
                  setState((s) => ({
                    highlights: s.highlights.map((x) => (x.id === h.id ? { ...x, note: e.target.value } : x)),
                  }))
                }
              />
              <PassageVoice sourceId={source.id} page={h.page} highlightId={h.id} />
              <button className="tk-btn primary" onClick={() => addSection(h.id)}>
                {a.blocks.some((b) => b.passageId === h.id) ? 'Continue draft' : 'Write from passage'}
              </button>{' '}
              <button
                className="tk-btn"
                onClick={() => {
                  const pinned = a.quoteCards.find((q) => q.highlightId === h.id)
                  if (pinned) {
                    setUI({ readerOrigin: undefined, returnToDesk: undefined, focusObjectId: pinned.id })
                    closeReader()
                    return
                  }
                  const id = newId('quote')
                  const v = a.thesis.viewport
                  setState({
                    quoteCards: [
                      ...a.quoteCards,
                      {
                        id,
                        highlightId: h.id,
                        position: freeSpot(
                          a,
                          { x: (innerWidth / 2 - v.x) / v.zoom - 115, y: (innerHeight / 2 - v.y) / v.zoom },
                          230,
                          135,
                        ),
                      },
                    ],
                  })
                  setUI({ readerOrigin: undefined, returnToDesk: undefined, focusObjectId: id })
                  closeReader()
                }}
              >
                {a.quoteCards.some((q) => q.highlightId === h.id) ? 'Show on canvas' : 'Pin to canvas'}
              </button>
            </article>
          ))}
      </aside>
      <Judge
        passage={
          selection
            ? { ...selection, page }
            : judging && { text: judging.text, page: judging.page, rects: found?.length ? found : undefined }
        }
      />
    </section>
  )
}
