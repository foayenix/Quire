import { useReactFlow, useViewport } from '@xyflow/react'

/** Bottom-right zoom control (− 100% +) — frame #2a. */
export function ZoomControl() {
  const { zoomIn, zoomOut, fitView } = useReactFlow()
  const { zoom } = useViewport()

  const btn = {
    font: '400 14px var(--font-sans)',
    color: 'var(--ink-secondary)',
    background: 'none',
    border: 'none',
    padding: 0,
    lineHeight: 1,
  } as const

  return (
    <div
      className="tk-zoom"
      style={{
        position: 'absolute',
        bottom: 24,
        right: 20,
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        background: 'var(--paper)',
        border: '1px solid var(--border)',
        borderRadius: 9,
        padding: '7px 13px',
        boxShadow: '0 2px 8px rgba(42,37,30,.08)',
        zIndex: 20,
      }}
    >
      <button
        style={btn}
        aria-label="Fit canvas"
        title="Fit all cards"
        onClick={() =>
          void fitView({
            padding: 0.22,
            maxZoom: 1,
            duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 220,
          })
        }
      >
        Fit
      </button>
      <button style={btn} onClick={() => zoomOut({ duration: 120 })} aria-label="Zoom out">
        −
      </button>
      <span
        style={{
          font: '400 11.5px var(--font-mono)',
          color: 'var(--ink-secondary)',
          minWidth: 34,
          textAlign: 'center',
        }}
      >
        {Math.round(zoom * 100)}%
      </span>
      <button style={btn} onClick={() => zoomIn({ duration: 120 })} aria-label="Zoom in">
        +
      </button>
    </div>
  )
}
