// Service worker de ReCo Sizoo (RNF01): permite abrir la app y registrar vacunaciones sin conexión.
// Los registros pendientes viven en localStorage (src/data/colaOffline.js); este archivo solo se
// ocupa de que la app, sus recursos y los datos mínimos de la campaña estén disponibles offline.
const VERSION = 'reco-sizoo-v1'
const CACHE_APP = `${VERSION}-app`
const CACHE_API = `${VERSION}-api`

// Únicos datos de la API que se guardan para uso sin conexión (los necesita la pantalla de vacunación)
const API_OFFLINE = ['/api/catalogos', '/api/campanias']

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_APP)
      await cache.addAll(['/manifest.webmanifest', '/favicon.svg', '/icon-192.png', '/icon-512.png', '/logo-muni.png'])
      // Guarda la página y los archivos compilados (JS/CSS con hash) que referencia
      const pagina = await fetch('/', { cache: 'reload' })
      await cache.put('/', pagina.clone())
      const html = await pagina.text()
      const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1])
      await cache.addAll(assets)
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const nombre of await caches.keys()) {
        if (!nombre.startsWith(VERSION)) await caches.delete(nombre)
      }
      await self.clients.claim()
    })(),
  )
})

// Al cerrar sesión se borran los datos de la API guardados para offline
self.addEventListener('message', (event) => {
  if (event.data === 'limpiar-api') event.waitUntil(caches.delete(CACHE_API))
})

async function redPrimero(request, nombreCache, clave = request) {
  const cache = await caches.open(nombreCache)
  try {
    const res = await fetch(request)
    if (res.ok) cache.put(clave, res.clone())
    return res
  } catch {
    const guardado = await cache.match(clave)
    if (guardado) return guardado
    throw new Error('Sin conexión y sin copia guardada')
  }
}

async function cachePrimero(request) {
  const cache = await caches.open(CACHE_APP)
  const guardado = await cache.match(request)
  if (guardado) return guardado
  const res = await fetch(request)
  if (res.ok) cache.put(request, res.clone())
  return res
}

async function guardadoYActualizar(request) {
  const cache = await caches.open(CACHE_APP)
  const guardado = await cache.match(request)
  const actualizacion = fetch(request)
    .then((res) => {
      if (res.ok || res.type === 'opaque') cache.put(request, res.clone())
      return res
    })
    .catch(() => guardado)
  return guardado ?? actualizacion
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)

  // Tipografías de Google Fonts
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(guardadoYActualizar(request))
    return
  }
  if (url.origin !== self.location.origin) return

  if (url.pathname.startsWith('/api/')) {
    // El token no forma parte de la clave: la copia es por ruta
    if (API_OFFLINE.includes(url.pathname)) event.respondWith(redPrimero(request, CACHE_API, url.pathname))
    return
  }
  if (url.pathname.startsWith('/uploads/')) return

  // Navegación (incluye /reclamos): la app es de una sola página
  if (request.mode === 'navigate') {
    event.respondWith(redPrimero(request, CACHE_APP, '/').catch(() => caches.match('/')))
    return
  }
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cachePrimero(request))
    return
  }
  event.respondWith(guardadoYActualizar(request))
})
