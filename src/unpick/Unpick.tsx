import { useEffect, useRef, useState } from 'react'
import { FoldedPageGlyph } from '../components/glyphs'
import { getDB } from '../db'
import { parsePdf } from '../pdf/parsePdf'
import { getState, setUI, useApp } from '../store'
import type { ParsedPaper } from './parse'
import { readPages } from './pdf'
import { createCopy } from './save'
import { Explorer } from './Explorer'
import './unpick.css'

function leave() {
  setUI({ overlay: null, unpickFile: undefined, unpickTarget: undefined, returnToUnpick: undefined })
}

export function Unpick() {
  const a = useApp()
  const [adding, add] = useState(!!a.ui.unpickFile)
  const exploring = a.thesis.unpick && !adding
  const [saving, setSaving] = useState(false)
  function close() {
    if (saving) return
    if (!exploring && a.thesis.unpick) {
      setUI({ unpickFile: undefined })
      add(false)
    } else leave()
  }
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open]')) close()
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  })
  if (exploring) return <Explorer start={() => add(true)} close={close} />
  return <ImportPaper close={close} saving={saving} setSaving={setSaving} />
}

function ImportPaper({
  close,
  saving,
  setSaving,
}: {
  close: () => void
  saving: boolean
  setSaving: (v: boolean) => void
}) {
  const a = useApp()
  const [progress, report] = useState('')
  const [error, fail] = useState('')
  const [title, name] = useState('')
  const [draft, show] = useState<{ file: File; paper: ParsedPaper; pages: number }>()
  const input = useRef<HTMLInputElement>(null)
  const generation = useRef(0)
  const worker = useRef<Worker | null>(null)
  const pending = a.ui.unpickFile
  useEffect(() => {
    if (pending) void fromLibrary(pending.id, pending.name)
    return () => {
      generation.current++
      worker.current?.terminate()
    }
  }, [pending])
  async function fromLibrary(id: string, filename: string) {
    const old = generation.current
    const blob = await (await getDB()).get('files', id).catch(() => undefined)
    if (old !== generation.current) return
    if (!blob) return fail('This attachment is missing. Choose the PDF from your device.')
    void read(new File([blob], filename, { type: 'application/pdf' }))
  }
  async function read(file: File) {
    if (progress || saving) return
    const run = ++generation.current
    fail('')
    show(undefined)
    report('Opening PDF…')
    try {
      const pages = await readPages(file, (i, n) => {
        if (run !== generation.current) throw Error('Cancelled')
        report('Reading page ' + i + ' of ' + n + '…')
      })
      if (run !== generation.current) return
      if (!pages.some((p) => p.trim()))
        return fail('No readable text found. Run OCR on scanned pages, then choose the searchable PDF.')
      report('Matching citations to the bibliography…')
      const paper = await new Promise<ParsedPaper>((resolve, reject) => {
        const task = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
        worker.current = task
        task.onmessage = (e) => resolve(e.data)
        task.onerror = () => reject(Error('Could not reconstruct the text. Try a smaller section.'))
        task.postMessage(pages)
      })
      if (run !== generation.current) return
      if (!paper.blocks.length) return fail('No body text found. Check the PDF or choose a different file.')
      const meta = await parsePdf(file).catch(() => undefined)
      if (run !== generation.current) return
      name(meta?.title || file.name.replace(/\.pdf$/i, ''))
      show({ file, paper, pages: pages.length })
    } catch (e) {
      if (run === generation.current)
        fail(
          e instanceof Error &&
            /^(Choose a PDF|Split this PDF|This PDF contains|Could not reconstruct)/.test(e.message)
            ? e.message
            : 'Unable to read this file. Choose a searchable, unlocked PDF.',
        )
    } finally {
      if (run === generation.current) {
        worker.current?.terminate()
        worker.current = null
        report('')
      }
    }
  }
  async function save() {
    if (!draft || saving || !title.trim()) return
    setSaving(true)
    fail('')
    try {
      await createCopy(draft.paper, draft.file, title.trim(), draft.pages)
    } catch (e) {
      if (getState().thesis.id === a.thesis.id)
        fail(
          e instanceof Error && e.message.startsWith('Copy saved')
            ? e.message
            : 'Could not save the project. Check available storage and try again. Your current project is intact.',
        )
    } finally {
      setSaving(false)
    }
  }
  const refs = a.sources.filter((s) => s.fileId)
  const markers = draft?.paper.blocks.flatMap((b) => b.sentences.flatMap((t) => t.citations)) || []
  const matched = markers.filter((c) => c.keys.length && !c.unresolved).length
  return (
    <div className="tk-shade">
      <section className="tk-modal up-load">
        <header>
          <div>
            <small>TOKASI &nbsp; / &nbsp; UNPICK</small>
            <h2>{draft ? 'Review the paper' : 'Unpick a paper'}</h2>
          </div>
          <button className="tk-btn" disabled={saving} onClick={close}>
            Close
          </button>
        </header>
        <div className="tk-scroll">
          {progress ? (
            <div className="up-status" role="status">
              <FoldedPageGlyph size={44} />
              {progress}
            </div>
          ) : draft ? (
            <>
              <label className="up-label">
                Project title
                <input className="up-field" value={title} onChange={(e) => name(e.target.value)} />
              </label>
              <div className="up-meta">
                {draft.file.name} · {draft.pages} pages
              </div>
              <div className="up-preview">
                {draft.paper.blocks.length} blocks · {draft.paper.references.length} references
                <br />
                {matched} of {markers.length} detected citation groups matched
              </div>
              <p>
                Check the reading order and references. A match identifies a citation. Check the source before
                relying on it. Ambiguous groups stay in the text.
              </p>
              {draft.paper.warnings.map((w, i) => (
                <div className="up-warning" key={i}>
                  {w}
                </div>
              ))}
              <details>
                <summary>Preview extracted text</summary>
                {draft.paper.blocks.slice(0, 3).map((b, i) => (
                  <p key={i}>
                    <b>
                      {b.section} · p. {b.page}
                    </b>
                    <br />
                    {b.sentences.map((t) => t.text).join('')}
                  </p>
                ))}
              </details>
              <p>
                Rebuild creates a separate, editable project with the original PDF. Keep the authors’
                attribution when you reuse any text.
              </p>
              <div className="up-row">
                <button
                  disabled={saving || !title.trim()}
                  className="tk-btn primary"
                  onClick={() => void save()}
                >
                  {saving ? 'Saving…' : 'Rebuild as new project'}
                </button>
                <button
                  disabled={saving}
                  className="tk-btn"
                  onClick={() => {
                    show(undefined)
                    fail('')
                  }}
                >
                  Change paper
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                className="up-drop"
                onClick={() => input.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  const f = e.dataTransfer.files[0]
                  if (f) void read(f)
                }}
              >
                <FoldedPageGlyph size={52} />
                <span>Choose a paper or drop it here</span>
                <span>Searchable PDF · Up to 100 MB and 500 pages</span>
              </button>
              <input
                hidden
                ref={input}
                type="file"
                accept=".pdf,application/pdf"
                aria-label="Paper to unpick"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (file) void read(file)
                }}
              />
              {refs.length > 0 && (
                <label className="up-label">
                  Or choose a paper in this project
                  <select
                    className="up-field"
                    value=""
                    onChange={(e) => {
                      const s = refs.find((r) => r.id === e.target.value)
                      if (s?.fileId) void fromLibrary(s.fileId, s.fileName || s.title + '.pdf')
                    }}
                  >
                    <option value="">Select a PDF…</option>
                    {refs.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <p>See the paper as a board of passages and linked sources. Processing happens on this device. Scans need OCR first.</p>
              <a className="tk-link" href="/?unpick-demo" target="_blank" rel="noopener">Explore an example board ↗</a>
            </>
          )}
          {error && (
            <p role="alert" className="up-warning">
              {error}
            </p>
          )}
        </div>
      </section>
    </div>
  )
}
