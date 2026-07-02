import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/global.css'
import App from './App'
import { setUI } from './store'

// First run: the three-step tour owns the empty canvas. Stage 14's
// persistence will skip this when a saved thesis is found.
setUI({ onboardingStep: 1 })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
