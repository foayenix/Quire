import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/global.css'
import App from './App'
import { setState } from './store'
import { sampleState } from './model/sample'

// Seed the sample thesis until onboarding (Stage 13) and persistence
// (Stage 14) take over first-run state.
setState(sampleState())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
