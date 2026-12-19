import { useEffect, useRef, useState } from 'react'
import { getDocument, TextLayer, type PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { getDB } from '../db'
import { useApp, setState, setUI, newId } from '../store'
import { closeReader } from './openReader'
import type { Source, Highlight } from '../model/types'
import '../pdf/parsePdf'

export function PdfReader({ source }: { source: Source }) {
  const a = useApp(),
    selected = a.ui.readerHighlightId
  const notes = a.highlights.filter((h) => h.sourceId === source.id)
  const [page, go] = useState(notes.find((h) => h.id === selected)?.page || 1)
  const [pdf, load] = useState<PDFDocumentProxy>(),
    [error, fail] = useState('')
  const [selection, pick] = useState<Pick<Highlight, 'text' | 'rects'>>(),
    [zoom, scale] = useState(1)
  const [scan, scanned] = useState(false)
  const sheet = useRef<HTMLDivElement>(null),
    container = useRef<HTMLDivElement>(null)
  const [width, resize] = useState(700)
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
      if (!stopped) load(document)
    }
    open().catch(() => {
      if (!stopped) fail('Could not read the stored PDF. Try restoring a verified backup.')
    })
    const obs = new ResizeObserver(([entry]) => resize(Math.min(850, Math.max(250, entry.contentRect.width - 30))))
    obs.observe(container.current!)
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeReader()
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
      if (!stopped) scanned(!layer.textContent?.trim())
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
    const id = newId('hl')
    setState((s) => ({ highlights: [...s.highlights, { ...selection, id, page, sourceId: source.id }] }))
    setUI({ readerHighlightId: id })
    pick(undefined)
    window.getSelection()?.removeAllRanges()
  }
  return (
    <section className="pdf-reader">
      <header>
        <button className="tk-btn" onClick={closeReader}>
          {a.ui.returnToDesk?'← Manuscript':'← Canvas'}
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
        </div>
      </main>
      <aside>
        <small>HIGHLIGHTS · {notes.length}</small>
        <p>
          Select text on a page, then choose Highlight. Type @ in a draft and press Tab on this source to cite a
          passage.
        </p>
        {[...notes]
          .sort((x, y) => Number(y.id === selected) - Number(x.id === selected))
          .map((h) => (
            <article key={h.id}>
              <button
                onClick={() => {
                  go(h.page)
                  setUI({ readerHighlightId: h.id })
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
              <button
                className="tk-btn"
                onClick={() => {
                  const v = a.thesis.viewport
                  setState({
                    quoteCards: [
                      ...a.quoteCards,
                      {
                        id: newId('quote'),
                        highlightId: h.id,
                        position: { x: (innerWidth / 2 - v.x) / v.zoom, y: (innerHeight / 2 - v.y) / v.zoom },
                      },
                    ],
                  })
                  closeReader()
                }}
              >
                Pin to canvas
              </button>
            </article>
          ))}
      </aside>
    </section>
  )
}
