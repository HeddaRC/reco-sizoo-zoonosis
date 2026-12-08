import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import ReclamoPublico from './components/ReclamoPublico.jsx'

// CU04.1 (Portal Web): /reclamos es la única ruta pública, sin inicio de sesión; el resto de la
// aplicación vive detrás del login en App.jsx
const esPortalReclamos = window.location.pathname.replace(/\/+$/, '') === '/reclamos'

// RNF01: service worker para trabajar sin conexión. Solo en producción (en desarrollo interfiere con HMR)
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}

createRoot(document.getElementById('root')).render(
  <StrictMode>{esPortalReclamos ? <ReclamoPublico /> : <App />}</StrictMode>,
)
