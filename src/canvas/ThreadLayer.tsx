import { useEffect, useState } from 'react'
import { useNodes, useViewport, ViewportPortal, type Node } from '@xyflow/react'
import { useApp, setUI, getState, type LinkSuggestion } from '../store'
import type { Stitch, ThreadType, XY } from '../model/types'
import { rectEdgePoint, sentenceAnchorOffset, threadPath, type ThreadPath } from './threadGeometry'
import { StitchPopover } from './StitchPopover'
import { MAP_ZOOM } from './mapMode'
import { judge } from '../links/FindLinks'
import { suggestionsFor, uncited } from '../links/links'

/** Re-measure once after mount and when fonts finish loading (layout shifts). */
function useMeasureTick() {
  const [, setTick] = useState(0)
  useEffect(() => {
    const bump = () => setTick((t) => t + 1)
    const raf = requestAnimationFrame(bump)
    document.fonts?.ready.then(bump).catch(() => {})
    window.addEventListener('resize', bump)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', bump)
    }
  }, [])
}

interface ResolvedThread {
  stitch: Stitch
  path: ThreadPath
}

function nodeRect(node: Node) {
  return {
    x: node.position.x,
    y: node.position.y,
    w: node.measured?.width ?? 200,
    h: node.measured?.height ?? 90,
  }
}

/** All stitch threads + selection treatment, drawn in flow coordinates. */
export function ThreadLayer() {
  const app = useApp()
  const nodes = useNodes()
  const { zoom } = useViewport()
  useMeasureTick()

  const nodeById = new Map(nodes.map((n) => [n.id, n]))
  const selectedId = app.ui.selection?.kind === 'stitch' ? app.ui.selection.id : null

  const pathBetween = (sourceId: string, blockId: string, sentenceId: string) => {
    const srcNode = nodeById.get(sourceId)
    const blkNode = nodeById.get(blockId)
    if (!srcNode || !blkNode) return
    const offset = sentenceAnchorOffset(sentenceId, zoom)
    if (!offset) return
    const anchor: XY = {
      x: blkNode.position.x + (srcNode.position.x < blkNode.position.x ? -3 : nodeRect(blkNode).w + 3),
      y: blkNode.position.y + offset.y,
    }
    return threadPath(rectEdgePoint(nodeRect(srcNode), anchor), anchor)
  }

  const resolved: ResolvedThread[] = []
  for (const stitch of app.stitches) {
    if(app.ui.focusMode && ![stitch.sourceId,stitch.blockId,stitch.id].includes(app.ui.selection?.id||''))continue
    const path = pathBetween(stitch.sourceId, stitch.blockId, stitch.sentenceId)
    if (path) resolved.push({ stitch, path })
  }

  // Suggested links hang as loose dotted stitches while Review is open, one for each paper and sentence.
  const loose: Array<{ item: LinkSuggestion; path: ThreadPath }> = []
  if (app.ui.panel === 'review' && Object.keys(app.ui.links.found).length)
    for (const query of uncited()) {
      const block = app.blocks.find((b) => b.sentences.some((s) => s.id === query.key))
      for (const item of suggestionsFor(query) ?? []) {
        if (loose.some((l) => l.item.key === item.key && l.item.sourceId === item.sourceId)) continue
        const path = pathBetween(item.sourceId, block!.id, item.key)
        if (path) loose.push({ item, path })
      }
    }

  const selected = resolved.find((r) => r.stitch.id === selectedId) ?? null

  return (
    <ViewportPortal>
      <svg
        style={{ position: 'absolute', top: 0, left: 0, overflow: 'visible', pointerEvents: 'none', zIndex: 900 }}
        width={1}
        height={1}
      >
        {resolved.map(({ stitch, path }) => (
          <Thread
            key={stitch.id}
            type={stitch.type}
            path={path}
            selected={stitch.id === selectedId}
            mapZoom={zoom < MAP_ZOOM ? zoom : undefined}
            onClick={() => setUI({ selection: { kind: 'stitch', id: stitch.id } })}
          />
        ))}
        {loose.map(({ item, path }) => (
          <g key={item.id}>
            <path
              d={path.d}
              fill="none"
              stroke="var(--accent)"
              strokeWidth={2.2 / Math.min(1, zoom)}
              strokeLinecap="round"
              strokeDasharray={`0.1 ${7 / Math.min(1, zoom)}`}
            />
            <path
              d={path.d}
              data-suggested={item.key}
              fill="none"
              stroke="transparent"
              strokeWidth={14}
              style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
              onClick={(e) => {
                e.stopPropagation()
                judge(item, 'review')
              }}
            >
              <title>Read the suggested passage</title>
            </path>
          </g>
        ))}
        {/* contradicts hotspots ringed while Review is open */}
        {app.ui.panel === 'review' &&
          resolved
            .filter((r) => r.stitch.type === 'contradicts')
            .map((r) => (
              <circle
                key={`ring-${r.stitch.id}`}
                cx={r.path.origin.x}
                cy={r.path.origin.y}
                r={14}
                fill="none"
                stroke="rgba(var(--accent-rgb),.3)"
                strokeWidth={1.2}
                strokeDasharray="3 4"
              />
            ))}
      </svg>
      {selected && <TypePill type={selected.stitch.type} origin={selected.path.origin} />}
      {selected && <StitchPopover stitch={selected.stitch} midpoint={selected.path.midpoint} />}
    </ViewportPortal>
  )
}

function Thread({
  type,
  path,
  selected,
  onClick,
  mapZoom,
  accent = 'var(--accent)',
}: {
  type: ThreadType
  path: ThreadPath
  selected?: boolean
  onClick?: () => void
  /** set when the canvas is in map state — threads keep a 1.2px screen width */
  mapZoom?: number
  accent?: string
}) {
  const strokeWidth = mapZoom ? 1.2 / mapZoom : selected ? 1.8 : 1.4
  const dash = type === 'contradicts' ? (mapZoom ? `${4 / mapZoom} ${4 / mapZoom}` : '6 6') : undefined
  return (
    <g>
      {selected && !mapZoom && (
        <path d={path.d} fill="none" stroke="var(--thread-underlay)" strokeWidth={7} strokeLinecap="round" />
      )}
      {!mapZoom && <circle cx={path.origin.x} cy={path.origin.y} r={selected ? 4 : 3} fill={accent} />}
      <path
        d={path.d}
        fill="none"
        stroke={accent}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={dash}
        style={{ transition: 'stroke-width .15s ease' }}
      />
      {type === 'supports' && (
        <path
          d={path.d}
          fill="none"
          stroke={accent}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          opacity={0.5}
          transform={mapZoom ? `translate(${2 / mapZoom} ${4 / mapZoom})` : 'translate(2 4)'}
        />
      )}
      {!mapZoom && (
        <circle
          cx={path.anchor.x}
          cy={path.anchor.y}
          r={selected ? 3 : 2.2}
          fill="none"
          stroke={accent}
          strokeWidth={strokeWidth}
        />
      )}
      {selected && !mapZoom && (
        <>
          <circle cx={path.origin.x} cy={path.origin.y} r={9} fill="none" stroke="rgba(var(--accent-rgb),.35)" strokeWidth={1.4} />
          <circle cx={path.anchor.x} cy={path.anchor.y} r={9} fill="none" stroke="rgba(var(--accent-rgb),.35)" strokeWidth={1.4} />
        </>
      )}
      {/* invisible wide hit area for selection (inert while a thread is being payed out) */}
      <path
        d={path.d}
        fill="none"
        stroke="transparent"
        strokeWidth={12}
        style={{
          pointerEvents: onClick && !getState().ui.dragCite ? 'stroke' : 'none',
          cursor: 'pointer',
        }}
        onClick={(e) => {
          e.stopPropagation()
          onClick?.()
        }}
      />
    </g>
  )
}

export { Thread }

/** Small type pill near the origin of a selected thread — frame #2a. */
function TypePill({ type, origin }: { type: ThreadType; origin: XY }) {
  return (
    <div
      style={{
        position: 'absolute',
        left: origin.x + 8,
        top: origin.y + 8,
        font: '500 10px var(--font-sans)',
        color: 'var(--accent)',
        background: 'var(--paper)',
        border: '1px solid rgba(var(--accent-rgb),.35)',
        borderRadius: 99,
        padding: '2px 8px',
        zIndex: 901,
        whiteSpace: 'nowrap',
      }}
    >
      {type}
    </div>
  )
}

/** Clear stitch selection when clicking elsewhere (wired from pane click). */
export function clearStitchSelection() {
  if (getState().ui.selection?.kind === 'stitch') setUI({ selection: null })
}
