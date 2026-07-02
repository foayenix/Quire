import { useApp, setUI, setState, getState } from '../store'

/**
 * Dark-mode toggle — scoped to Canvas + Reader per the brief. Settings'
 * Appearance pane (Stage 12) reuses `setAppearance`.
 */
export function setAppearance(appearance: 'light' | 'dark') {
  const s = getState()
  setState({ thesis: { ...s.thesis, appearance } })
  setUI({ dark: appearance === 'dark' })
}

export function ThemeToggle() {
  const app = useApp()
  const dark = app.ui.dark
  return (
    <button
      onClick={() => setAppearance(dark ? 'light' : 'dark')}
      title={dark ? 'Back to daylight' : 'Candlelit study'}
      aria-label="Toggle appearance"
      style={{
        display: 'flex',
        alignItems: 'center',
        background: 'none',
        border: 'none',
        padding: 2,
        color: 'var(--ink-secondary)',
      }}
    >
      {dark ? (
        <svg width={14} height={14} viewBox="0 0 16 16">
          <circle cx={8} cy={8} r={3.2} stroke="currentColor" strokeWidth={1.3} fill="none" />
          <path
            d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M12.6 3.4l-1.4 1.4M4.8 11.2l-1.4 1.4"
            stroke="currentColor"
            strokeWidth={1.3}
            strokeLinecap="round"
          />
        </svg>
      ) : (
        <svg width={14} height={14} viewBox="0 0 16 16">
          <path
            d="M13.4 9.6A5.8 5.8 0 0 1 6.4 2.6a5.8 5.8 0 1 0 7 7Z"
            stroke="currentColor"
            strokeWidth={1.3}
            fill="none"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </button>
  )
}
