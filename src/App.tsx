import { CanvasView } from './canvas/CanvasView'
import { ReaderView } from './reader/ReaderView'
import { LibraryView } from './library/LibraryView'
import { SearchPalette, useSearchShortcut } from './modals/SearchPalette'
import { SettingsModal } from './modals/SettingsModal'
import { ImportModal } from './modals/ImportModal'
import { HelpModal } from './modals/HelpModal'
import { Toast } from './components/Toast'
import { useApp, setUI, getState } from './store'
import { useEffect } from 'react'

export default function App() {
  const app = useApp()
  useSearchShortcut()

  // ⌘, opens Settings, ⌘/ opens Help — from anywhere
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === ',') {
        e.preventDefault()
        const { ui } = getState()
        setUI({ overlay: ui.overlay === 'settings' ? null : 'settings' })
      }
      if ((e.metaKey || e.ctrlKey) && e.key === '/') {
        e.preventDefault()
        const { ui } = getState()
        setUI({ overlay: ui.overlay === 'help' ? null : 'help' })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // dark mode is scoped to Canvas + Reader; overlays map to the surface they sit over
  const dark = app.ui.dark && app.ui.view !== 'library'

  // quiet while the saved thesis unfolds from IndexedDB
  if (!app.hydrated) {
    return <div style={{ height: '100%', background: 'var(--field)' }} />
  }

  return (
    <div data-theme={dark ? 'dark' : undefined} style={{ position: 'relative', height: '100%' }}>
      {app.ui.view === 'reader' && app.ui.readerSourceId ? (
        <ReaderView />
      ) : app.ui.view === 'library' ? (
        <LibraryView />
      ) : (
        // keyed by thesis so a canvas switch remounts React Flow at that thesis's viewport
        <CanvasView key={app.thesis.id} />
      )}
      {app.ui.overlay === 'search' && <SearchPalette />}
      {app.ui.overlay === 'settings' && <SettingsModal />}
      {app.ui.overlay === 'import' && <ImportModal />}
      {app.ui.overlay === 'help' && <HelpModal />}
      <Toast />
    </div>
  )
}
