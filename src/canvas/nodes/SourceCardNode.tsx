import { memo, useMemo } from 'react'
import { useReactFlow, type NodeProps } from '@xyflow/react'
import { useApp, getState } from '../../store'
import { citedHighlightCount, highlightCount } from '../../model/derive'
import { startDragCite } from '../dragCite'
import { openReader } from '../../reader/openReader'
import { idNoise, mapScale, useMapMode } from '../mapMode'

/** Source card — 200px wide folded-paper card, frame #2a. */
export const SourceCardNode = memo(function SourceCardNode({ id, selected }: NodeProps) {
  const app = useApp()
  const { screenToFlowPosition } = useReactFlow()
  const { mapMode, zoom } = useMapMode()
  const source = useMemo(() => app.sources.find((s) => s.id === id), [app.sources, id])
  if (!source) return null

  if (mapMode) {
    // semantic zoom: text degrades to placeholder strokes at a fixed screen size
    const s = mapScale(zoom)
    return (
      <div className="q-fade-in" style={{ width: 70 * s, height: 40 * s }}>
        <div
          style={{
            transform: `scale(${s})`,
            transformOrigin: 'top left',
            width: 70,
            height: 40,
            background: 'var(--paper)',
            border: selected ? '1.5px solid var(--accent)' : '1px solid rgba(42,37,30,.14)',
            borderRadius: 4,
            padding: '6px 7px',
            boxShadow: selected ? '0 0 0 2px rgba(var(--accent-rgb),.12)' : 'none',
          }}
        >
          <div
            style={{
              width: `${55 + idNoise(id) * 22}%`,
              height: 3,
              borderRadius: 2,
              background: 'rgba(42,37,30,.22)',
            }}
          />
          <div
            style={{
              width: `${34 + idNoise(id, 7) * 14}%`,
              height: 2.5,
              borderRadius: 2,
              background: 'rgba(42,37,30,.1)',
              marginTop: 4,
            }}
          />
          <div style={{ width: 8, height: 3, borderRadius: 2, background: 'var(--hl-swatch)', marginTop: 6 }} />
        </div>
      </div>
    )
  }

  const highlights = highlightCount(app, id)
  const cited = citedHighlightCount(app, id)
  const threading = app.ui.activeTool === 'thread'

  const reviewFindings =
    app.ui.panel === 'review'
      ? app.ui.findings.filter((f) => !f.dismissed && f.objectKind === 'source' && f.objectId === id)
      : []
  const voicePill = reviewFindings.find((f) => f.pillLabel)?.pillLabel
  const unspent = reviewFindings.some((f) => f.category === 'Unspent reading')

  return (
    <div
      className="q-source-card"
      data-source-id={id}
      onPointerDown={(e) => {
        if (getState().ui.activeTool !== 'thread') return
        e.stopPropagation()
        e.preventDefault()
        const pt = screenToFlowPosition({ x: e.clientX, y: e.clientY })
        startDragCite({ sourceId: id, originPoint: pt, cursorPoint: pt })
      }}
      onDoubleClick={(e) => {
        e.stopPropagation()
        openReader(id)
      }}
      style={{
        cursor: threading ? 'crosshair' : undefined,
        width: 200,
        overflowWrap: 'anywhere',
        background: 'var(--paper)',
        border: selected ? 'var(--selection-border)' : '1px solid var(--border)',
        borderRadius: 8,
        padding: selected ? '10.5px 13.5px' : '11px 14px',
        boxShadow: selected ? 'var(--selection-glow)' : 'var(--shadow-resting)',
        opacity: unspent ? 0.55 : 1,
      }}
    >
      {voicePill && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            bottom: -26,
            font: '500 10px var(--font-sans)',
            color: 'var(--accent)',
            background: 'var(--paper)',
            border: '1px solid rgba(var(--accent-rgb),.35)',
            borderRadius: 99,
            padding: '2px 8px',
            whiteSpace: 'nowrap',
            opacity: 1,
          }}
        >
          {voicePill}
        </div>
      )}
      <div style={{ font: '600 15px/1.3 var(--font-serif)', color: 'var(--ink)' }}>{source.title}</div>
      <div style={{ font: '400 13px var(--font-sans)', color: 'var(--ink-secondary)', marginTop: 2 }}>
        {source.authors} · {source.year}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 7 }}>
        <div
          style={{
            width: 8,
            height: 8,
            borderRadius: 2,
            background: 'var(--hl-swatch)',
            border: '1px solid rgba(42,37,30,.15)',
          }}
        />
        <div style={{ font: '400 12.5px var(--font-sans)', color: 'var(--ink-secondary)' }}>
          {highlights} highlight{highlights === 1 ? '' : 's'}
          {cited > 0 && ` · ${cited} cited`}
        </div>
      </div>
    </div>
  )
})
