import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// Register zero-tap auto-updating PWA Service Worker in production builds
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => {
        // Check for updates every 30 minutes & whenever app comes back into view on Pixel
        setInterval(() => {
          void reg.update()
        }, 30 * 60 * 1000)

        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            void reg.update()
          }
        })
      })
      .catch(() => {
        // Service worker unavailable (e.g. file:// preview) — app continues normally
      })
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
