import { CanvasView } from './canvas/CanvasView'
import { ReaderView } from './reader/ReaderView'
import { LibraryView } from './library/LibraryView'
import { useApp } from './store'

export default function App() {
  const app = useApp()
  if (app.ui.view === 'reader' && app.ui.readerSourceId) return <ReaderView />
  if (app.ui.view === 'library') return <LibraryView />
  return <CanvasView />
}
