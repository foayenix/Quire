import { useLayoutEffect, useRef, useState } from 'react'
import { StitchGlyph } from './components/glyphs'
import './styles/demo.css'

const notes = [
  {
    quote: 'Eight of the ten plots under tree cover contained ferns.',
    claim: 'Ferns appeared in most of the shaded plots.',
    page: 14,
  },
  {
    quote: 'In the clearing, ferns grew in just two of the ten plots.',
    claim: 'Ferns were less common in the clearing.',
    page: 15,
  },
]

export function ThreadDemo() {
  const [index, choose] = useState(0)
  const [step, setStep] = useState(0)
  const [drag, move] = useState<{ x: number; y: number }>()
  const [path, draw] = useState('')
  const stage = useRef<HTMLDivElement>(null)
  const note = useRef<HTMLButtonElement>(null)
  const sentence = useRef<HTMLButtonElement>(null)
  const foot = useRef<HTMLButtonElement>(null)
  const start = useRef<{ id: number; x: number; y: number } | undefined>(undefined)
  const item = notes[index]
  const linked = step >= 2
  useLayoutEffect(() => {
    if (location.hash === '#workspace') stage.current?.closest('section')?.scrollIntoView({ behavior: 'instant' })
  }, [])
  const instructions = [
    'Select the passage in the field notes.',
    'Select the sentence the passage supports.',
    'Follow the citation back to the highlighted passage.',
    'You’re back at the exact passage behind the claim.',
  ]
  function advance(next: number) {
    setStep(next)
    requestAnimationFrame(() => {
      const target = next === 1 ? sentence.current : next === 2 ? foot.current : note.current
      target?.focus({ preventScroll: true })
      target?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    })
  }
  function reset(next: number) {
    choose(next)
    setStep(0)
    if (next !== index) requestAnimationFrame(() => note.current?.focus())
    move(undefined)
    start.current = undefined
  }
  useLayoutEffect(() => {
    if (!linked && !drag) return
    const root = stage.current!,
      a = note.current!,
      b = sentence.current!
    function redraw() {
      const r = root.getBoundingClientRect(),
        from = a.getBoundingClientRect(),
        to = b.getBoundingClientRect()
      const column = to.left < from.right
      const x = (column ? from.left + from.width * 0.79 : from.right + 12) - r.left
      const y = (column ? from.bottom + 5 : from.top + from.height / 2) - r.top
      const x2 = drag ? drag.x - r.left : (column ? to.left + to.width * 0.44 : to.left - 12) - r.left
      const y2 = drag ? drag.y - r.top : (column ? to.top - 6 : to.top + to.height / 2) - r.top
      const bend = column ? [x, y + 62, x2, y2 - 62] : [x + 75, y - 34, x2 - 75, y2 + 34]
      draw(['M', x, y, 'C', ...bend, x2, y2].join(' '))
    }
    redraw()
    const observer = new ResizeObserver(redraw)
    for (const el of [root, a, b]) observer.observe(el)
    return () => observer.disconnect()
  }, [linked, drag, index])
  return (
    <section id="workspace" className="wrap section demo" aria-labelledby="demo-title">
      <div className="demo-title">
        <div>
          <h2 id="demo-title">Follow the thread.</h2>
          <p>Try a citation with sample field notes. Your own library stays untouched.</p>
        </div>
        <a className="text-link" href="/?app">
          Open the workspace →
        </a>
      </div>
      <div className="demo-window">
        <div className="demo-bar">
          <div>
            <img src="/tokasi.svg" width="25" height="25" alt="" /> Woodland survey
          </div>
          <button onClick={() => reset(index)}>Reset</button>
        </div>
        <div className="demo-stage" ref={stage}>
          <article className="demo-paper demo-notes">
            <div className="demo-label">
              Field notes <span>p. {item.page}</span>
            </div>
            <h3>{index ? 'Open ground' : 'Under tree cover'}</h3>
            <button
              ref={note}
              aria-label={'Highlight passage on page ' + item.page + ': ' + item.quote}
              className={'demo-quote' + (step ? ' marked' : '') + (step === 3 ? ' found' : '')}
              onClick={() => {
                if (!step) advance(1)
              }}
              onPointerDown={(e) => {
                if (linked || !e.isPrimary || e.button !== 0) return
                start.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
                e.currentTarget.setPointerCapture(e.pointerId)
              }}
              onPointerMove={(e) => {
                const s = start.current
                if (!s || s.id !== e.pointerId || Math.hypot(e.clientX - s.x, e.clientY - s.y) < 6) return
                setStep(1)
                move({ x: e.clientX, y: e.clientY })
              }}
              onLostPointerCapture={() => {
                start.current = undefined
                move(undefined)
              }}
              onPointerUp={(e) => {
                if (start.current?.id !== e.pointerId) return
                const hit = document.elementFromPoint(e.clientX, e.clientY)
                if (hit && sentence.current?.contains(hit)) advance(2)
                start.current = undefined
                move(undefined)
              }}
            >
              <span>{item.quote}</span>
            </button>
            <div className="demo-meta">
              {step === 3 ? 'Original passage' : step ? 'Highlighted' : 'Select to highlight'}
            </div>
          </article>
          <article className="demo-paper demo-draft">
            <div className="demo-label">
              Manuscript <span>§ 2.1</span>
            </div>
            <h3>Findings</h3>
            <button
              ref={sentence}
              className={'demo-sentence' + (step === 1 ? ' ready' : '') + (linked ? ' linked' : '')}
              aria-disabled={!step}
              onClick={() => {
                if (step) advance(linked ? 3 : 2)
              }}
            >
              {item.claim}
              {linked && <sup>1</sup>}
            </button>
            {linked ? (
              <button className="demo-citation" ref={foot} onClick={() => advance(3)}>
                <sup>1</sup> Woodland Survey, p. {item.page} <span aria-hidden="true">←</span>
              </button>
            ) : (
              <div className="demo-meta">{step ? 'Select to cite' : 'No citation yet'}</div>
            )}
          </article>
          {(linked || drag) && (
            <svg className="demo-thread" aria-hidden="true">
              <defs>
                <marker id="knot" markerWidth="7" markerHeight="7" refX="3.5" refY="3.5">
                  <circle cx="3.5" cy="3.5" r="2.3" fill="currentColor" />
                </marker>
              </defs>
              <path
                key={drag ? 'drag' : step}
                d={path}
                markerStart="url(#knot)"
                markerEnd="url(#knot)"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                pathLength="1"
                className={drag ? '' : step === 3 ? 'reverse' : 'forward'}
              />
            </svg>
          )}
        </div>
        <div className="demo-guide">
          <span role="status" aria-live="polite">
            <StitchGlyph size={22} />
            {instructions[step]}
          </span>
          <button className="launch" onClick={() => (step === 3 ? reset(1 - index) : advance(step + 1))}>
            {['Highlight passage', 'Link to sentence', 'Follow citation', 'Try another passage'][step]}{' '}
            <span>→</span>
          </button>
        </div>
      </div>
      <p className="demo-after">
        Bring your own PDFs or import references from Zotero. Link supporting or conflicting evidence, then export
        your manuscript to Word, LaTeX or PDF.
      </p>
    </section>
  )
}
