import { useEffect, useState } from 'react'
import { useApp } from '../store'

function phrase(lastSavedAt: number | null, now: number): string | null {
  if (lastSavedAt === null) return null
  const mins = Math.floor((now - lastSavedAt) / 60000)
  if (mins < 1) return 'Saved · just now'
  return `Saved · ${mins}m ago`
}

/** "Saved · 2m ago" autosave indicator in the top bar. */
export function SavedIndicator() {
  const app = useApp()
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(t)
  }, [])

  const text = phrase(app.thesis.lastSavedAt, now)
  if(app.ui.saveFailed)return <span role="alert">Save failed</span>
  if(app.ui.saving)return <span className="save-status">Saving…</span>
  if (!text) return null
  return <span className="save-status" style={{ font: '400 12.5px var(--font-sans)', color: 'var(--ink-secondary)' }}>{text}</span>
}
