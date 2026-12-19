import { useLayoutEffect, useRef, useState, type ComponentProps } from 'react'
import type { Block } from '../model/types'
import { useApp, setState, setUI, newId } from '../store'
import { StitchGlyph } from '../components/glyphs'

export function WritingField(props: ComponentProps<'textarea'>) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const field = ref.current!
    function resize() {
      if (CSS.supports('field-sizing', 'content')) return
      field.style.height = 'auto'
      field.style.height = field.scrollHeight + 'px'
    }
    resize()
    const obs = new ResizeObserver((entries) => {
      if (entries[0].contentRect.width !== last) {
        last = entries[0].contentRect.width
        resize()
      }
    })
    let last = 0
    obs.observe(field)
    return () => obs.disconnect()
  }, [props.value])
  return <textarea rows={1} {...props} ref={ref} />
}

export function AddReference({ block }: { block: Block }) {
  const a = useApp()
  const [open, show] = useState(false)
  const [claim, pick] = useState('')
  const [source, choose] = useState('')
  const [highlight, mark] = useState('')
  const claims = block.sentences.filter((s) => s.text.trim())
  const selected = claims.find((s) => s.id === claim) ?? claims[0]
  const src = a.sources.find((s) => s.id === source) ?? a.sources[0]
  const passages = a.highlights.filter((h) => h.sourceId === src?.id)
  const existing = a.stitches.some(
    (st) =>
      st.sentenceId === selected?.id && st.sourceId === src?.id && st.highlightId === (highlight || undefined),
  )
  if (!selected) return null
  if (!open)
    return (
      <button className="tk-link add-ref" onClick={() => show(true)}>
        <StitchGlyph /> Cite
      </button>
    )
  return (
    <div className="reference cite-picker">
      {src ? (
        <>
          <label>
            Sentence
            <select value={selected.id} onChange={(e) => pick(e.target.value)}>
              {claims.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.text}
                </option>
              ))}
            </select>
          </label>
          <p>{selected.text}</p>
          <label>
            Source
            <select
              value={src.id}
              onChange={(e) => {
                choose(e.target.value)
                mark('')
              }}
            >
              {a.sources.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title} · {s.authors} {s.year}
                </option>
              ))}
            </select>
          </label>
          {passages.length > 0 && (
            <label>
              Passage
              <select value={highlight} onChange={(e) => mark(e.target.value)}>
                <option value="">Whole source</option>
                {passages.map((h) => (
                  <option value={h.id} key={h.id}>
                    p. {h.page} · {h.text}
                  </option>
                ))}
              </select>
            </label>
          )}
          {highlight && <p>{passages.find((h) => h.id === highlight)?.text}</p>}
          <button
            className="tk-btn primary"
            disabled={existing}
            onClick={() => {
              setState((s) => ({
                stitches: [
                  ...s.stitches,
                  {
                    id: newId('st'),
                    type: 'cites',
                    sourceId: src.id,
                    highlightId: highlight || undefined,
                    blockId: block.id,
                    sentenceId: selected.id,
                    createdAt: Date.now(),
                  },
                ],
              }))
              show(false)
            }}
          >
            {existing ? 'Already linked' : 'Add citation'}
          </button>
        </>
      ) : (
        <button className="tk-btn primary" onClick={() => setUI({ overlay: 'import' })}>
          Import a source
        </button>
      )}
      <button className="tk-link" onClick={() => show(false)}>
        Cancel
      </button>
    </div>
  )
}
