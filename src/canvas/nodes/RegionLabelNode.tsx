import { memo, useMemo } from 'react'
import type { NodeProps } from '@xyflow/react'
import { useApp } from '../../store'
import { blockWordCount } from '../../model/derive'
import { mapScale, useMapMode } from '../mapMode'

/**
 * Region label — lightweight uppercase text, not a container (frame #2a).
 * At map zoom the label grows and gains a summary subline (frame #3f).
 */
export const RegionLabelNode = memo(function RegionLabelNode({ id }: NodeProps) {
  const app = useApp()
  const { mapMode, zoom } = useMapMode()
  const region = useMemo(() => app.regions.find((r) => r.id === id), [app.regions, id])
  const label = region?.label ?? null
  const unsorted = id === 'unsorted'

  const subline = useMemo(() => {
    if (!mapMode) return null
    if (unsorted) {
      const srcs = app.sources.filter((s) => !s.region).length
      const quotes = app.quoteCards.length
      const loose = app.blocks.filter((b) => b.spineIndex === null && !b.region).length
      const parts = [
        `${srcs} source${srcs === 1 ? '' : 's'}`,
        quotes ? `${quotes} quote${quotes === 1 ? '' : 's'}` : null,
        loose ? `${loose} loose block${loose === 1 ? '' : 's'}` : null,
      ].filter(Boolean)
      return parts.join(' · ')
    }
    const srcs = app.sources.filter((s) => s.region === id).length
    const blocks = app.blocks.filter((b) => b.region === id && !b.reserved)
    const words = blocks.reduce((sum, b) => sum + blockWordCount(b), 0)
    return `${srcs} source${srcs === 1 ? '' : 's'} · ${blocks.length} block${blocks.length === 1 ? '' : 's'} · ${words} words`
  }, [mapMode, unsorted, app.sources, app.blocks, app.quoteCards, id])

  if (label === null) return null

  if (mapMode) {
    const s = mapScale(zoom)
    return (
      <div className="q-fade-in" style={{ width: 320 * s, height: 40 * s, pointerEvents: 'none' }}>
        <div style={{ transform: `scale(${s})`, transformOrigin: 'top left', width: 320 }}>
          <div
            style={{
              font: '500 19px var(--font-sans)',
              letterSpacing: '.16em',
              textTransform: 'uppercase',
              color: unsorted ? 'var(--ink-secondary)' : 'var(--ink-secondary)',
              whiteSpace: 'nowrap',
            }}
          >
            {label}
          </div>
          {subline && (
            <div style={{ font: '400 12px var(--font-sans)', color: 'var(--ink-secondary)', marginTop: 3 }}>
              {subline}
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div
      style={{
        font: '500 12px var(--font-sans)',
        letterSpacing: '.16em',
        textTransform: 'uppercase',
        color: unsorted ? 'var(--ink-secondary)' : 'var(--ink-secondary)',
        whiteSpace: 'nowrap',
      }}
    >
      {label}
    </div>
  )
})
