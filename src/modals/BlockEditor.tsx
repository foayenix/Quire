import { useEffect, useMemo, useRef, useState } from 'react'
import { ViewportPortal, useViewport } from '@xyflow/react'
import { useApp, setState, setUI, getState, newId } from '../store'
import type { Highlight, Source } from '../model/types'
import { rebuildSentences, sentenceAtOffset } from '../model/sentences'
import { highlightCount } from '../model/derive'

interface PendingCite {
  offset: number
  sourceId: string
  highlightId?: string
}

interface PaletteState {
  query: string
  tokenStart: number // char offset of '@'
  active: number
  /** when set, Tab moved us into picking a highlight of this source */
  pickingSource: Source | null
  caretLeft: number
}

/** Focused block editing + @-cite palette — frame #4c. */
export function BlockEditor() {
  const app = useApp()
  const blockId = app.ui.editingBlockId
  const block = app.blocks.find((b) => b.id === blockId)
  const { zoom } = useViewport()

  const editorRef = useRef<HTMLDivElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const [text, setText] = useState('')
  const [kicker, setKicker] = useState('')
  const [palette, setPalette] = useState<PaletteState | null>(null)
  const pendingCites = useRef<PendingCite[]>([])

  // initialise from the block once
  useEffect(() => {
    if (!block) return
    const t = block.sentences.map((s) => s.text).join('')
    setText(t)
    setKicker(block.kicker)
    pendingCites.current = []
    requestAnimationFrame(() => {
      const el = editorRef.current
      if (!el) return
      el.textContent = t
      el.focus()
      // caret to end
      const sel = window.getSelection()
      const range = document.createRange()
      range.selectNodeContents(el)
      range.collapse(false)
      sel?.removeAllRanges()
      sel?.addRange(range)
    })
  }, [block?.id])

  const sources = useMemo(() => {
    if (!palette || palette.pickingSource) return []
    const q = palette.query.toLowerCase()
    return getState()
      .sources.filter(
        (s) =>
          !q ||
          s.citationKey.toLowerCase().includes(q) ||
          s.title.toLowerCase().includes(q) ||
          s.authors.toLowerCase().includes(q),
      )
      .slice(0, 5)
  }, [palette?.query, palette?.pickingSource])

  const highlights: Highlight[] = useMemo(() => {
    if (!palette?.pickingSource) return []
    return getState()
      .highlights.filter((h) => h.sourceId === palette.pickingSource!.id)
      .slice(0, 5)
  }, [palette?.pickingSource])

  if (!block) return null

  const caretOffset = (): number => {
    const el = editorRef.current
    const sel = window.getSelection()
    if (!el || !sel || sel.rangeCount === 0) return 0
    const range = sel.getRangeAt(0)
    const pre = range.cloneRange()
    pre.selectNodeContents(el)
    pre.setEnd(range.endContainer, range.endOffset)
    return pre.toString().length
  }

  const caretLeftPx = (): number => {
    const sel = window.getSelection()
    const wrap = wrapRef.current
    if (!sel || sel.rangeCount === 0 || !wrap) return 40
    const rect = sel.getRangeAt(0).getBoundingClientRect()
    const wrapRect = wrap.getBoundingClientRect()
    if (!rect || rect.width === 0 && rect.height === 0 && rect.left === 0) return 40
    return Math.max(0, Math.min(280, (rect.left - wrapRect.left) / zoom))
  }

  const syncPalette = (t: string) => {
    const off = caretOffset()
    const before = t.slice(0, off)
    const m = before.match(/@([a-z0-9]*)$/i)
    if (m) {
      setPalette((p) => ({
        query: m[1],
        tokenStart: off - m[0].length,
        active: 0,
        pickingSource: p?.pickingSource && m[1] === p.query ? p.pickingSource : null,
        caretLeft: caretLeftPx(),
      }))
    } else {
      setPalette(null)
    }
  }

  const onInput = () => {
    const t = editorRef.current?.textContent ?? ''
    setText(t)
    syncPalette(t)
  }

  const cite = (source: Source, highlight?: Highlight) => {
    if (!palette) return
    const el = editorRef.current
    if (!el) return
    // remove the @token from the text
    const t = el.textContent ?? ''
    const tokenEnd = palette.tokenStart + 1 + palette.query.length
    const next = t.slice(0, palette.tokenStart) + t.slice(tokenEnd)
    el.textContent = next
    setText(next)
    pendingCites.current.push({ offset: Math.max(0, palette.tokenStart - 1), sourceId: source.id, highlightId: highlight?.id })
    setPalette(null)
    // restore caret at token position
    const sel = window.getSelection()
    const range = document.createRange()
    let remaining = palette.tokenStart
    let node = el.firstChild
    while (node && remaining > (node.textContent?.length ?? 0)) {
      remaining -= node.textContent?.length ?? 0
      node = node.nextSibling
    }
    if (node) {
      range.setStart(node, Math.min(remaining, node.textContent?.length ?? 0))
      range.collapse(true)
      sel?.removeAllRanges()
      sel?.addRange(range)
    }
    el.focus()
  }

  const save = () => {
    const s = getState()
    const b = s.blocks.find((x) => x.id === blockId)
    if (!b) return
    const sentences = rebuildSentences(b.sentences, text)
    const newStitches = pendingCites.current
      .map((pc) => {
        const idx = sentenceAtOffset(sentences, pc.offset)
        const sentence = sentences[idx]
        if (!sentence) return null
        return {
          id: newId('st'),
          sourceId: pc.sourceId,
          highlightId: pc.highlightId,
          blockId: b.id,
          sentenceId: sentence.id,
          type: 'cites' as const,
          createdAt: Date.now(),
        }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
    // drop stitches whose sentence didn't survive the edit
    const surviving = new Set(sentences.map((x) => x.id))
    setState({
      blocks: s.blocks.map((x) =>
        x.id === b.id ? { ...x, kicker: kicker.trim() || x.kicker, sentences, wordCount: undefined } : x,
      ),
      stitches: [...s.stitches.filter((st) => st.blockId !== b.id || surviving.has(st.sentenceId)), ...newStitches],
      thesis: { ...s.thesis, lastSavedAt: Date.now() },
    })
    pendingCites.current = []
    setUI({ editingBlockId: null })
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      if (palette) setPalette(null)
      else save()
      return
    }
    if (!palette) return
    const list = palette.pickingSource ? highlights : sources
    if (e.key === 'ArrowDown') {
      setPalette({ ...palette, active: Math.min(palette.active + 1, list.length - 1) })
      e.preventDefault()
    } else if (e.key === 'ArrowUp') {
      setPalette({ ...palette, active: Math.max(palette.active - 1, 0) })
      e.preventDefault()
    } else if (e.key === 'Tab') {
      e.preventDefault()
      if (!palette.pickingSource && sources[palette.active]) {
        setPalette({ ...palette, pickingSource: sources[palette.active], active: 0 })
      }
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (palette.pickingSource) {
        const h = highlights[palette.active]
        if (h) cite(palette.pickingSource, h)
      } else {
        const s = sources[palette.active]
        if (s) cite(s)
      }
    }
  }

  const words = text.split(/\s+/).filter(Boolean).length

  return (
    <>
      <div
        onClick={save}
        style={{ position: 'absolute', inset: 0, background: 'rgba(42,37,30,.08)', zIndex: 45 }}
      />
      <ViewportPortal>
        <div
          ref={wrapRef}
          style={{ position: 'absolute', left: block.position.x - 40, top: block.position.y - 20, zIndex: 946, pointerEvents: 'all' }}
        >
          <div
            style={{
              width: 560,
              background: 'var(--paper-block)',
              border: '1.5px solid var(--accent)',
              borderRadius: 10,
              padding: '20px 26px 14px',
              boxShadow: '0 0 0 4px rgba(var(--accent-rgb),.1), 0 10px 30px rgba(42,37,30,.12)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
              <input
                value={kicker}
                onChange={(e) => setKicker(e.target.value)}
                placeholder="Kicker — a number and a name"
                style={{
                  font: '600 10.5px var(--font-sans)',
                  letterSpacing: '.14em',
                  textTransform: 'uppercase',
                  color: 'var(--ink-faint)',
                  border: 'none',
                  background: 'transparent',
                  outline: 'none',
                  flex: 1,
                }}
              />
              <span style={{ font: '400 10.5px var(--font-sans)', color: 'var(--ink-faint)', flex: 'none' }}>
                editing
              </span>
            </div>
            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              spellCheck={false}
              onInput={onInput}
              onKeyDown={onKeyDown}
              onKeyUp={() => syncPalette(editorRef.current?.textContent ?? '')}
              onPaste={(e) => {
                e.preventDefault()
                document.execCommand('insertText', false, e.clipboardData.getData('text/plain'))
              }}
              style={{
                font: '400 15px/1.8 var(--font-serif)',
                color: 'var(--ink-prose)',
                marginTop: 12,
                minHeight: 80,
                outline: 'none',
                textWrap: 'pretty',
                caretColor: 'var(--accent)',
                whiteSpace: 'pre-wrap',
              }}
            />
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                marginTop: 12,
                borderTop: '1px solid var(--border-hairline)',
                paddingTop: 9,
              }}
            >
              <span style={{ font: '400 10.5px var(--font-sans)', color: 'var(--ink-faint)' }}>
                {words} word{words === 1 ? '' : 's'} · saved as you type
              </span>
              <span style={{ font: '400 10.5px var(--font-mono)', color: 'var(--ink-faint)' }}>esc to finish</span>
            </div>
          </div>

          {palette && (
            <div
              style={{
                position: 'absolute',
                top: '100%',
                marginTop: 10,
                left: Math.min(220, palette.caretLeft),
                width: 420,
                background: 'var(--paper)',
                border: '1px solid rgba(42,37,30,.15)',
                borderRadius: 10,
                boxShadow: 'var(--shadow-popover)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  padding: '10px 16px',
                  borderBottom: '1px solid var(--border-hairline)',
                  font: '400 11px var(--font-sans)',
                  color: 'var(--ink-tertiary)',
                }}
              >
                {palette.pickingSource
                  ? `A highlight from ${palette.pickingSource.title} — the stitch will hold the passage`
                  : 'Cite a source — keep typing to filter'}
              </div>

              {!palette.pickingSource &&
                sources.map((s, i) => (
                  <div
                    key={s.id}
                    onMouseDown={(e) => {
                      e.preventDefault()
                      cite(s)
                    }}
                    onMouseEnter={() => setPalette({ ...palette, active: i })}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '11px 16px',
                      background: i === palette.active ? 'rgba(var(--accent-rgb),.07)' : 'transparent',
                      cursor: 'pointer',
                    }}
                  >
                    <span style={{ font: '400 11px var(--font-mono)', color: i === palette.active ? 'var(--accent)' : 'var(--ink-faint)' }}>
                      {s.citationKey}
                    </span>
                    <span style={{ font: `${i === palette.active ? 500 : 400} 13px var(--font-serif)`, color: 'var(--ink)' }}>
                      {s.title}
                    </span>
                    <span style={{ marginLeft: 'auto', font: '400 10.5px var(--font-sans)', color: 'var(--ink-tertiary)' }}>
                      {highlightCount(getState(), s.id)} highlights
                    </span>
                  </div>
                ))}
              {!palette.pickingSource && sources.length === 0 && (
                <div style={{ padding: '14px 16px', font: '400 12px var(--font-sans)', color: 'var(--ink-faint)' }}>
                  No source answers to “{palette.query}” — import it first, and it will be here.
                </div>
              )}

              {palette.pickingSource &&
                highlights.map((h, i) => (
                  <div
                    key={h.id}
                    onMouseDown={(e) => {
                      e.preventDefault()
                      cite(palette.pickingSource!, h)
                    }}
                    onMouseEnter={() => setPalette({ ...palette, active: i })}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '11px 16px',
                      background: i === palette.active ? 'rgba(var(--accent-rgb),.07)' : 'transparent',
                      cursor: 'pointer',
                    }}
                  >
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 2,
                        background: 'var(--hl-swatch)',
                        border: '1px solid rgba(42,37,30,.15)',
                        flex: 'none',
                      }}
                    />
                    <span
                      style={{
                        font: 'italic 400 12.5px var(--font-serif)',
                        color: 'var(--quote-ink)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      “…{h.text.slice(0, 58)}…”
                    </span>
                    <span style={{ marginLeft: 'auto', font: '400 10.5px var(--font-sans)', color: 'var(--ink-tertiary)', flex: 'none' }}>
                      p. {h.page}
                    </span>
                  </div>
                ))}
              {palette.pickingSource && highlights.length === 0 && (
                <div style={{ padding: '14px 16px', font: '400 12px var(--font-sans)', color: 'var(--ink-faint)' }}>
                  Nothing marked in this source yet — Enter cites the whole work instead.
                </div>
              )}

              <div
                style={{
                  padding: '9px 16px',
                  borderTop: '1px solid var(--border-hairline)',
                  display: 'flex',
                  gap: 14,
                }}
              >
                {(palette.pickingSource
                  ? [
                      ['↵', 'stitch the highlight'],
                      ['esc', 'dismiss'],
                    ]
                  : [
                      ['↵', 'cite the work'],
                      ['⇥', 'pick a highlight to stitch'],
                      ['esc', 'dismiss'],
                    ]
                ).map(([k, label]) => (
                  <span key={k} style={{ font: '400 10.5px var(--font-sans)', color: 'var(--ink-tertiary)' }}>
                    <span style={{ fontFamily: 'var(--font-mono)' }}>{k}</span> {label}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </ViewportPortal>
    </>
  )
}
