import { memo, useMemo } from 'react'
import type { NodeProps } from '@xyflow/react'
import { useApp } from '../../store'

/** Region label — lightweight uppercase text, not a container. Frame #2a. */
export const RegionLabelNode = memo(function RegionLabelNode({ id }: NodeProps) {
  const app = useApp()
  const region = useMemo(() => app.regions.find((r) => r.id === id), [app.regions, id])
  const label = region?.label ?? (id === 'unsorted' ? 'Unsorted' : null)
  if (label === null) return null

  return (
    <div
      style={{
        font: '500 10.5px var(--font-sans)',
        letterSpacing: '.16em',
        textTransform: 'uppercase',
        color: id === 'unsorted' ? 'var(--ink-faintest)' : 'var(--ink-faint)',
        whiteSpace: 'nowrap',
      }}
    >
      {label}
    </div>
  )
})
