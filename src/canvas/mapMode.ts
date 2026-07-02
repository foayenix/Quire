import { useStore } from '@xyflow/react'

/** Below this zoom the canvas crossfades to the semantic map state (#3f). */
export const MAP_ZOOM = 0.35

/** Live zoom from React Flow; re-renders only when zoom (not pan) changes. */
export function useCanvasZoom(): number {
  return useStore((s) => s.transform[2])
}

export function useMapMode(): { mapMode: boolean; zoom: number } {
  const zoom = useCanvasZoom()
  return { mapMode: zoom < MAP_ZOOM, zoom }
}

/**
 * Scale factor for screen-fixed map objects. Capped so that on a compact
 * canvas the tiny cards/labels shrink gently past 24% instead of colliding.
 */
export function mapScale(zoom: number): number {
  return 1 / Math.max(zoom, 0.24)
}

/** Stable pseudo-random 0..1 per id — placeholder stroke widths keep identity. */
export function idNoise(id: string, salt = 0): number {
  let h = 2166136261 ^ salt
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return ((h >>> 0) % 1000) / 1000
}
