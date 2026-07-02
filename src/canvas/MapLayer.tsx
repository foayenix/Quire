import { useMemo } from 'react'
import { useNodes, useReactFlow, ViewportPortal } from '@xyflow/react'
import { useApp } from '../store'
import { useMapMode } from './mapMode'

interface Hull {
  id: string
  x: number
  y: number
  w: number
  h: number
}

/**
 * Map state (#3f): dashed rounded hulls around each region's members.
 * Double-click a hull to dive back in.
 */
export function MapLayer() {
  const app = useApp()
  const nodes = useNodes()
  const { mapMode, zoom } = useMapMode()
  const { fitBounds } = useReactFlow()

  const hulls = useMemo<Hull[]>(() => {
    if (!mapMode) return []
    const regionOf = new Map<string, string>()
    for (const s of app.sources) if (s.region) regionOf.set(s.id, s.region)
    for (const b of app.blocks) if (b.region && !b.reserved) regionOf.set(b.id, b.region)

    const boxes = new Map<string, { minX: number; minY: number; maxX: number; maxY: number }>()
    for (const node of nodes) {
      const region = regionOf.get(node.id)
      if (!region) continue
      const w = node.measured?.width ?? 200
      const h = node.measured?.height ?? 100
      const box = boxes.get(region) ?? { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }
      box.minX = Math.min(box.minX, node.position.x)
      box.minY = Math.min(box.minY, node.position.y)
      box.maxX = Math.max(box.maxX, node.position.x + w)
      box.maxY = Math.max(box.maxY, node.position.y + h)
      boxes.set(region, box)
    }
    const pad = 36
    return [...boxes.entries()].map(([id, b]) => ({
      id,
      x: b.minX - pad,
      y: b.minY - pad,
      w: b.maxX - b.minX + pad * 2,
      h: b.maxY - b.minY + pad * 2,
    }))
  }, [mapMode, nodes, app.sources, app.blocks])

  if (!mapMode) return null

  const s = 1 / zoom
  return (
    <ViewportPortal>
      <svg
        className="q-fade-in"
        style={{ position: 'absolute', top: 0, left: 0, overflow: 'visible', pointerEvents: 'none', zIndex: 0 }}
        width={1}
        height={1}
      >
        {hulls.map((hull) => (
          <rect
            key={hull.id}
            x={hull.x}
            y={hull.y}
            width={hull.w}
            height={hull.h}
            rx={18 * s}
            fill="rgba(255,253,248,.4)"
            stroke="rgba(42,37,30,.14)"
            strokeWidth={s}
            strokeDasharray={`${4 * s} ${4 * s}`}
            style={{ pointerEvents: 'all', cursor: 'zoom-in' }}
            onDoubleClick={(e) => {
              e.stopPropagation()
              fitBounds(
                { x: hull.x, y: hull.y, width: hull.w, height: hull.h },
                { duration: 500, padding: 0.15 },
              )
            }}
          />
        ))}
      </svg>
    </ViewportPortal>
  )
}
