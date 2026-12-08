// Cliente de la API REST (server/index.js). El token de sesión vive en sessionStorage.
const CLAVE = 'reco-sizoo-sesion'

export function sesionGuardada() {
  try {
    return JSON.parse(sessionStorage.getItem(CLAVE))
  } catch {
    return null
  }
}

function guardarSesion(sesion) {
  try {
    if (sesion) sessionStorage.setItem(CLAVE, JSON.stringify(sesion))
    else sessionStorage.removeItem(CLAVE)
  } catch {
    // sin almacenamiento: la sesión dura hasta recargar la página
  }
}

let alVencerSesion = () => {}
export const onSesionVencida = (fn) => {
  alVencerSesion = fn
}

async function pedir(metodo, ruta, cuerpo) {
  const headers = { 'Content-Type': 'application/json' }
  const token = sesionGuardada()?.token
  if (token) headers.Authorization = `Bearer ${token}`
  let res
  try {
    res = await fetch(`/api${ruta}`, { method: metodo, headers, body: cuerpo ? JSON.stringify(cuerpo) : undefined })
  } catch {
    throw new Error('No se pudo conectar con el servidor. Verifique que esté en ejecución.')
  }
  const datos = await res.json().catch(() => ({}))
  if (res.status === 401 && ruta !== '/login') {
    guardarSesion(null)
    alVencerSesion()
  }
  if (!res.ok) throw new Error(datos.error ?? `Error ${res.status}`)
  return datos
}

// Descarga de archivos (exportación de reportes): el servidor fija el nombre vía Content-Disposition.
async function descargarArchivo(ruta) {
  const headers = {}
  const token = sesionGuardada()?.token
  if (token) headers.Authorization = `Bearer ${token}`
  let res
  try {
    res = await fetch(`/api${ruta}`, { headers })
  } catch {
    throw new Error('No se pudo conectar con el servidor. Verifique que esté en ejecución.')
  }
  if (!res.ok) {
    const datos = await res.json().catch(() => ({}))
    throw new Error(datos.error ?? `Error ${res.status}`)
  }
  const nombre = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? 'reporte'
  const url = URL.createObjectURL(await res.blob())
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export const api = {
  async login(usuario, password) {
    const sesion = await pedir('POST', '/login', { usuario, password })
    guardarSesion(sesion)
    return sesion.usuario
  },
  async logout() {
    await pedir('POST', '/logout').catch(() => {})
    guardarSesion(null)
    // Borra los datos guardados para uso sin conexión (service worker) de este usuario
    navigator.serviceWorker?.controller?.postMessage('limpiar-api')
  },
  catalogos: () => pedir('GET', '/catalogos'),
  buscarCiudadano: (dni) => pedir('GET', `/ciudadanos/${encodeURIComponent(dni)}`),
  agenda: (sede, fecha) => pedir('GET', `/agenda?sede=${sede}&fecha=${fecha}`),
  turnosDelDia: (fecha) => pedir('GET', `/turnos?fecha=${fecha}`),
  buscarTurnos: (q) => pedir('GET', `/turnos?q=${encodeURIComponent(q)}`),
  asignarTurno: (datos) => pedir('POST', '/turnos', datos),
  cambiarEstado: (numero, estado, motivo) => pedir('PATCH', `/turnos/${numero}/estado`, { estado, motivo }),
  historialEstados: (numero) => pedir('GET', `/turnos/${numero}/historial`),
  verHistoria: (numero) => pedir('GET', `/turnos/${numero}/historia`),
  cargarHistoria: (numero, datos) => pedir('POST', `/turnos/${numero}/historia`, datos),
  auditoria: () => pedir('GET', '/auditoria'),
  // CU01 Gestión de Padrón
  listarCiudadanos: (q) => pedir('GET', `/ciudadanos?q=${encodeURIComponent(q)}`),
  crearCiudadano: (datos) => pedir('POST', '/ciudadanos', datos),
  actualizarCiudadano: (dni, datos) => pedir('PUT', `/ciudadanos/${dni}`, datos),
  listarMascotas: (q) => pedir('GET', `/mascotas?q=${encodeURIComponent(q)}`),
  crearMascota: (datos) => pedir('POST', '/mascotas', datos),
  actualizarMascota: (id, datos) => pedir('PUT', `/mascotas/${id}`, datos),
  historialMascota: (id) => pedir('GET', `/mascotas/${id}/historial`),
  listarPPP: () => pedir('GET', '/ppp'),
  registrarPPP: (datos) => pedir('POST', '/ppp', datos),
  // CU06.2 Gestionar Usuarios y Roles
  listarUsuarios: () => pedir('GET', '/usuarios'),
  crearUsuario: (datos) => pedir('POST', '/usuarios', datos),
  actualizarUsuario: (id, datos) => pedir('PUT', `/usuarios/${id}`, datos),
  // CU03 Gestión de Campañas
  listarCampanias: () => pedir('GET', '/campanias'),
  crearCampania: (datos) => pedir('POST', '/campanias', datos),
  actualizarCampania: (id, datos) => pedir('PUT', `/campanias/${id}`, datos),
  listarVacunaciones: (idCampania) => pedir('GET', `/campanias/${idCampania}/vacunaciones`),
  registrarVacunacion: (idCampania, datos) => pedir('POST', `/campanias/${idCampania}/vacunaciones`, datos),
  // RF11: carnet oficial de vacunación (PDF)
  descargarCarnet: (idVacunacion) => descargarArchivo(`/vacunaciones/${idVacunacion}/carnet.pdf`),
  // CU04 Gestión de Denuncias
  listarDenuncias: (params = {}) => {
    const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v))
    return pedir('GET', `/denuncias${q.toString() ? `?${q}` : ''}`)
  },
  obtenerDenuncia: (id) => pedir('GET', `/denuncias/${id}`),
  crearDenuncia: (datos) => pedir('POST', '/denuncias', datos),
  asignarInspector: (id, idInspector) => pedir('PATCH', `/denuncias/${id}/inspector`, { idInspector }),
  cargarEvidencia: (id, archivos) => pedir('POST', `/denuncias/${id}/evidencia`, { archivos }),
  cambiarEstadoDenuncia: (id, estado, actaInfraccion, detalle) => pedir('PATCH', `/denuncias/${id}/estado`, { estado, actaInfraccion, detalle }),
  // CU04.1 (Portal Web): formulario público, sin sesión
  crearReclamoPublico: (datos) => pedir('POST', '/reclamos-publicos', datos),
  // CU05.1 Mapa de Calor Territorial
  obtenerMapaCalor: () => pedir('GET', '/reportes/mapa-calor'),
  // CU05.2 Exportar Reporte Epidemiológico
  obtenerReporteConsolidado: () => pedir('GET', '/reportes/consolidado'),
  exportarReporteExcel: () => descargarArchivo('/reportes/exportar.xlsx'),
  exportarReportePdf: () => descargarArchivo('/reportes/exportar.pdf'),
}
