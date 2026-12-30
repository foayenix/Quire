import { Unpick } from './unpick/Unpick'
import { FocusScope } from './components/FocusScope'
import { OnboardingWelcome } from './onboarding/Onboarding'
import { PdfReader } from './reader/PdfReader'
import { Desk } from './modals/Desk'
import { Vault } from './modals/Vault'
import { flushSave } from './store/persist'
import { getDB } from './db'
import { pending } from './updates'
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
  const paper = app.sources.find((s) => s.id === app.ui.readerSourceId)
  useEffect(() => {
    const notify = () => setUI({ toast: 'An update is ready. Open Backups to review it.' })
    window.addEventListener('tokasi-update', notify)
    if (pending()) notify()
    return () => window.removeEventListener('tokasi-update', notify)
  }, [])
  useEffect(() => {
    if (!app.hydrated) return
    const check = async () => {
      const db = await getDB()
      const last = Math.max(
        Number((await db.get('meta', 'downloaded')) || 0),
        Number((await db.get('meta', 'reminded')) || 0),
      )
      if (!last || Date.now() - last > 30 * 86400000) {
        if (last) setUI({ toast: 'Monthly reminder · Download a fresh copy of your library in Backups.' })
        await db.put('meta', String(Date.now()), 'reminded')
      }
    }
    void check().catch(() => {})
  }, [app.hydrated])

  // ⌘, opens Settings, ⌘/ opens Help — from anywhere
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (getState().ui.overlay === 'unpick') return
      if (e.key === 'Escape' && getState().ui.overlay === 'desk') {
        setUI({ overlay: null })
        return
      }
      if (getState().ui.onboardingStep === 1 || getState().ui.editingBlockId || getState().ui.overlay === 'vault')
        return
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

  const overlay = app.ui.overlay ?? (app.ui.onboardingStep === 1 ? 'welcome' : null)
  const names = {
    unpick:'Unpick a paper',
    welcome: 'Welcome to Tokasi',
    vault: 'Backups and updates',
    desk: 'Writing desk',
    settings: 'Settings',
    search: 'Search',
    help: 'Help',
    import: 'New source',
    export: 'Export',
  }
  const dark = app.ui.dark

  // quiet while the saved thesis unfolds from IndexedDB
  if (app.ui.startupError)
    return (
      <div className="tk-shade">
        <div className="tk-modal" style={{ padding: 30 }}>
          <h2>Tokasi</h2>
          <p>{app.ui.startupError}</p>
          <button className="tk-btn" onClick={() => location.reload()}>
            Try again
          </button>
        </div>
      </div>
    )
  if (!app.hydrated) {
    return (
      <div className="opening" role="status">
        <img src="/tokasi.svg" width="42" height="42" alt="" /> Opening your library…
      </div>
    )
  }

  return (
    <div data-theme={dark ? 'dark' : undefined} style={{ position: 'relative', height: '100%' }}>
      <div style={{ height: '100%' }}>
        {overlay === 'unpick' ? null : app.ui.view === 'reader' && app.ui.readerSourceId ? (
          paper?.fileId ? (
            <PdfReader key={paper.id} source={paper} />
          ) : (
            <ReaderView />
          )
        ) : app.ui.view === 'library' ? (
          <LibraryView />
        ) : (
          // keyed by thesis so a canvas switch remounts React Flow at that thesis's viewport
          <CanvasView key={app.thesis.id} />
        )}
      </div>
      {overlay && (
        <FocusScope key={overlay} label={names[overlay]}>
          {overlay === 'unpick' && <Unpick key={app.thesis.id}/>}
          {overlay === 'welcome' && <OnboardingWelcome />}
          {app.ui.overlay === 'search' && <SearchPalette />}
          {app.ui.overlay === 'settings' && <SettingsModal />}
          {app.ui.overlay === 'import' && <ImportModal />}
          {app.ui.overlay === 'help' && <HelpModal />}
          {app.ui.overlay === 'vault' && <Vault />}
          {app.ui.overlay === 'desk' && <Desk />}
          <SaveError />
        </FocusScope>
      )}
      {!overlay && <SaveError />}
      <Toast />
    </div>
  )
}

function SaveError() {
  const app = useApp()
  return (
    app.ui.saveFailed && (
      <div role="alert" className="save-error">
        Changes could not be saved. Keep this window open and check your storage.{' '}
        <button className="tk-btn" onClick={() => void flushSave().catch(() => {})}>
          Retry
        </button>
      </div>
    )
  )
}
