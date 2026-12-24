import { useEffect, useRef, useState } from 'react'
import { useReactFlow, ViewportPortal } from '@xyflow/react'
import { useApp, setUI, setState, getState, newId } from '../store'
import type { ThreadType, XY } from '../model/types'
import { sentenceAnchorOffset, threadPath } from './threadGeometry'
import { cancelDragCite, hitTestSentence } from './dragCite'

function commit(type: ThreadType) {
  const s = getState()
  const dc = s.ui.dragCite
  if (!dc?.target || !dc.picking) return
  const { blockId, sentenceId } = dc.target
  const { sourceId, highlightId } = dc
  if (
    !s.blocks.some((b) => b.id === blockId && b.sentences.some((t) => t.id === sentenceId)) ||
    !s.sources.some((x) => x.id === sourceId)
  )
    return cancelDragCite()
  if (
    s.stitches.some(
      (x) =>
        x.sentenceId === sentenceId &&
        x.blockId === blockId &&
        x.sourceId === sourceId &&
        x.highlightId === highlightId,
    )
  ) {
    setUI({ dragCite: null, toast: 'This source is already linked here. Change the relationship in Manuscript.' })
    return
  }
  setState({
    stitches: [
      ...s.stitches,
      { id: newId('st'), sourceId, highlightId, blockId, sentenceId, type, createdAt: Date.now() },
    ],
  })
  setUI({ dragCite: null })
}

const TYPES: ThreadType[] = ['cites', 'supports', 'contradicts']

/**
 * Drag-to-cite — frame #2c. Pay out (thread follows cursor with slight lag),
 * aim (per-sentence targets, store-driven hover treatment), drop (type-picker
 * pill row; Enter = cites, Tab cycles, Esc cancels), settle (thread relaxes,
 * stitch commits).
 */
export function DragCiteLayer() {
  const app = useApp()
  const drag = app.ui.dragCite
  const { screenToFlowPosition, getZoom } = useReactFlow()

  const [endpoint, setEndpoint] = useState<XY | null>(null)
  const cursorRef = useRef<XY | null>(null)
  const endpointRef = useRef<XY | null>(null)

  const active = drag != null

  useEffect(() => {
    if (!active) {
      setEndpoint(null)
      cursorRef.current = null
      endpointRef.current = null
      return
    }

    const d = getState().ui.dragCite!
    cursorRef.current = d.cursorPoint
    endpointRef.current = d.originPoint

    let raf = 0
    const step = () => {
      const target = cursorRef.current
      const cur = endpointRef.current
      if (target && cur) {
        // slight physical weight: the curve lags the pointer
        const k = 0.35
        const nx = cur.x + (target.x - cur.x) * k
        const ny = cur.y + (target.y - cur.y) * k
        endpointRef.current = { x: nx, y: ny }
        setEndpoint({ x: nx, y: ny })
      }
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)

    const anchorPointFor = (blockId: string, sentenceId: string): XY | null => {
      const block = getState().blocks.find((b) => b.id === blockId)
      const offset = sentenceAnchorOffset(sentenceId, getZoom())
      if (!block || !offset) return null
      return { x: block.position.x + offset.x - 7, y: block.position.y + offset.y }
    }

    const onPointerMove = (e: PointerEvent) => {
      const state = getState()
      const dc = state.ui.dragCite
      if (!dc || dc.picking) return
      cursorRef.current = screenToFlowPosition({ x: e.clientX, y: e.clientY })
      const next = hitTestSentence(e.clientX, e.clientY) ?? undefined
      const prev = dc.target
      if (prev?.blockId !== next?.blockId || prev?.sentenceId !== next?.sentenceId) {
        setUI({ dragCite: { ...dc, target: next } })
      }
    }

    const onPointerUp = (e: PointerEvent) => {
      const dc = getState().ui.dragCite
      if (!dc || dc.picking) return
      const target = hitTestSentence(e.clientX, e.clientY)
      if (target) {
        const anchor = anchorPointFor(target.blockId, target.sentenceId)
        if (anchor) cursorRef.current = anchor
        setUI({ dragCite: { ...dc, target, picking: true, pickType: 'cites' } })
      } else {
        cancelDragCite()
      }
      e.preventDefault()
    }

    const cancel = () => {
      if (!getState().ui.dragCite?.picking) cancelDragCite()
    }
    const onKeyDown = (e: KeyboardEvent) => {
      const dc = getState().ui.dragCite
      if (!dc) return
      if (e.key === 'Escape') {
        cancelDragCite()
        e.preventDefault()
        e.stopPropagation()
        return
      }
      if (!dc.picking) return
      if (e.key === 'Tab') {
        const idx = TYPES.indexOf(dc.pickType ?? 'cites')
        setUI({ dragCite: { ...dc, pickType: TYPES[(idx + 1) % TYPES.length] } })
        e.preventDefault()
      } else if (e.key === 'Enter') {
        commit(dc.pickType ?? 'cites')
        e.preventDefault()
      }
    }

    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', cancel)
    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', cancel)
      window.removeEventListener('keydown', onKeyDown, true)
    }
  }, [active, screenToFlowPosition, getZoom])

  if (!drag || !endpoint) return null

  const path = threadPath(drag.originPoint, endpoint)

  return (
    <ViewportPortal>
      <svg
        style={{ position: 'absolute', top: 0, left: 0, overflow: 'visible', pointerEvents: 'none', zIndex: 950 }}
        width={1}
        height={1}
      >
        <circle cx={path.origin.x} cy={path.origin.y} r={3} fill="var(--accent)" />
        <path d={path.d} fill="none" stroke="var(--accent)" strokeWidth={1.5} strokeLinecap="round" />
        {(drag.target || drag.picking) && (
          <circle
            cx={path.anchor.x}
            cy={path.anchor.y}
            r={2.4}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={1.5}
          />
        )}
      </svg>

      {drag.picking && (
        <div
          style={{
            position: 'absolute',
            left: endpoint.x - 22,
            top: endpoint.y + 26,
            display: 'flex',
            gap: 2,
            background: 'var(--paper)',
            border: '1px solid rgba(42,37,30,.15)',
            borderRadius: 99,
            padding: 3,
            boxShadow: '0 3px 8px rgba(42,37,30,.12)',
            zIndex: 951,
            pointerEvents: 'all',
          }}
        >
          {TYPES.map((t) => {
            const sel = (drag.pickType ?? 'cites') === t
            return (
              <button
                key={t}
                onClick={() => commit(t)}
                style={{
                  font: `${sel ? 500 : 400} 11px var(--font-sans)`,
                  color: sel ? 'var(--on-accent)' : 'var(--ink-secondary)',
                  background: sel ? 'var(--accent)' : 'transparent',
                  border: 'none',
                  borderRadius: 99,
                  padding: '4px 11px',
                }}
              >
                {t}
              </button>
            )
          })}
        </div>
      )}
    </ViewportPortal>
  )
}
