import type { ReactNode } from 'react'
import { LogoMarkSmall } from './glyphs'

/**
 * Reusable top bar shell (Canvas / Reader / Library) — per frame #2a.
 * 52px tall, logo + "Tokasi" wordmark + divider + surface title on the left,
 * a status/actions area on the right.
 */
export function TopBar({
  title,
  titlePlaceholder = false,
  onTitleChange,
  left,
  right,
}: {
  title?: string
  /** Untitled state renders in the faint placeholder color (#2b). */
  titlePlaceholder?: boolean
  /** When set, the title is editable in place (canvas names its thesis here). */
  onTitleChange?: (title: string) => void
  /** Optional content replacing the logo group entirely (Reader back affordance). */
  left?: ReactNode
  right?: ReactNode
}) {
  return (
    <div className="tk-top"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: 52,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 20px',
        zIndex: 20,
        pointerEvents: 'none',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, pointerEvents: 'auto' }}>
        {left ?? (
          <>
            <LogoMarkSmall />
            <span style={{ font: "500 17px var(--font-serif)", color: 'var(--ink)' }}><a href="/" style={{color:'inherit',textDecoration:'none'}}>Tokasi</a></span>
            {title !== undefined && (
              <>
                <span style={{ width: 1, height: 16, background: 'var(--border)' }} />
                {onTitleChange ? (
                  <input
                    aria-label="Project title" className="q-title-input"
                    value={titlePlaceholder ? '' : title}
                    placeholder="Untitled thesis"
                    onChange={(e) => onTitleChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === 'Escape') (e.target as HTMLInputElement).blur()
                      e.stopPropagation()
                    }}
                    title="Name this thesis"
                    style={{
                      font: '400 14px var(--font-sans)',
                      color: 'var(--ink-secondary)',
                      background: 'transparent',
                      border: 'none',
                      outline: 'none',
                      padding: 0,
                      width: `${Math.max((titlePlaceholder ? 15 : title.length) + 2, 17)}ch`,
                      maxWidth: 380,
                    }}
                  />
                ) : (
                  <span
                    style={{
                      font: '400 14px var(--font-sans)',
                      color: titlePlaceholder ? 'var(--ink-faint)' : 'var(--ink-secondary)',
                    }}
                  >
                    {title}
                  </span>
                )}
              </>
            )}
          </>
        )}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, pointerEvents: 'auto' }}>{right}</div>
    </div>
  )
}

/** Quiet text button used in the top bar right area ("Library", "Saved · 2m ago"). */
export function TopBarText({
  children,
  onClick,
}: {
  children: ReactNode
  onClick?: () => void
}) {
  if (!onClick) {
    return <span style={{ font: '400 14px var(--font-sans)', color: 'var(--ink-secondary)' }}>{children}</span>
  }
  return (
    <button
      onClick={onClick}
      style={{
        font: '400 14px var(--font-sans)',
        color: 'var(--ink-secondary)',
        background: 'none',
        border: 'none',
        padding: 0,
      }}
    >
      {children}
    </button>
  )
}
