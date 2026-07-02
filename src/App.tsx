import { CanvasView } from './canvas/CanvasView'
import { ReaderView } from './reader/ReaderView'
import { useApp } from './store'

export default function App() {
  const app = useApp()
  if (app.ui.view === 'reader' && app.ui.readerSourceId) return <ReaderView />
  // 'library' arrives in Stage 10; fall back to canvas until then
  return <CanvasView />
}
