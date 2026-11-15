import '@fontsource-variable/bricolage-grotesque'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import App from './App'
import { SessionProvider } from './data/session'
import { ToastProvider } from './components/toast'
import './index.css'
import './theme-apple.css'

// Tema elegido en este navegador (claro/oscuro), antes de pintar nada.
try {
  const t = localStorage.getItem('gym-panel:theme')
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t
} catch {
  /* sin almacenamiento: sigue al sistema */
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SessionProvider>
      <ToastProvider>
        <App />
      </ToastProvider>
    </SessionProvider>
  </StrictMode>,
)
