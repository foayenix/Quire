import { SpineGlyph } from '../components/glyphs'

/** Vertical Spine tab on the right canvas edge — frame #2a. */
export function SpineTab({ onClick }: { onClick?: () => void }) {
  return (
    <button
      onClick={onClick}
      style={{
        position: 'absolute',
        right: 0,
        top: '50%',
        transform: 'translateY(-50%)',
        background: 'var(--paper)',
        border: '1px solid var(--border)',
        borderRight: 'none',
        borderRadius: '8px 0 0 8px',
        padding: '14px 7px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 8,
        boxShadow: '-1px 1px 3px rgba(42,37,30,.05)',
        zIndex: 20,
      }}
    >
      <SpineGlyph color="var(--ink-secondary)" />
      <span
        style={{
          writingMode: 'vertical-rl',
          font: '500 10.5px var(--font-sans)',
          letterSpacing: '.16em',
          textTransform: 'uppercase',
          color: 'var(--ink-secondary)',
        }}
      >
        Spine
      </span>
    </button>
  )
}
