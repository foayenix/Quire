import { useEffect } from 'react'
import { useApp, setUI } from '../store'

/** Quiet bottom-center toast pill — the product's only "notification". */
export function Toast() {
  const app = useApp()
  const toast = app.ui.toast

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setUI({ toast: null }), 5000)
    return () => clearTimeout(t)
  }, [toast])

  if (!toast) return null
  return (
    <div
      className="q-fade-in"
      style={{
        position: 'absolute',
        bottom: 76,
        left: '50%',
        transform: 'translateX(-50%)',
        background: 'var(--paper)',
        border: '1px solid var(--border)',
        borderRadius: 99,
        padding: '8px 18px',
        font: '400 12px var(--font-sans)',
        color: 'var(--ink-secondary)',
        boxShadow: 'var(--shadow-popover)',
        zIndex: 80,
        maxWidth: 520,
        textAlign: 'center',
        pointerEvents: 'none',
      }}
    >
      {toast}
    </div>
  )
}
