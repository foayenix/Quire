import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/global.css'
import App from './App'
import { initPersistence } from './store/persist'

// Hydrate the saved thesis from IndexedDB (or begin the first-run tour),
// then autosave every change.
void initPersistence()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
