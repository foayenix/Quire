import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/global.css'
import { offline } from './updates'
import { Landing } from './Landing'
const root = createRoot(document.getElementById('root')!)
offline()
if (new URLSearchParams(location.search).has('unpick-demo')) {
  document.title = 'Tokasi · Unpick a paper'
  void import('./unpick/BoardDemo')
    .then(({ BoardDemo }) => root.render(<BoardDemo />))
    .catch(() => {
      document.getElementById('root')!.textContent = 'Reconnect and refresh to open the example.'
    })
} else if (new URLSearchParams(location.search).has('app')) {
  document.title = 'Tokasi · Workspace'
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) location.reload()
  })
  void Promise.all([import('./App'), import('./store/persist')])
    .then(([{ default: App }, store]) => {
      root.render(
        <StrictMode>
          <App />
        </StrictMode>,
      )
      void store.initPersistence()
    })
    .catch(() => {
      document.getElementById('root')!.textContent =
        'Unable to load the app. Reconnect and refresh to finish installing Tokasi.'
    })
} else root.render(<Landing />)
