// CU03.2/CU03.3: cola local de vacunaciones cargadas en terreno sin conexión, pendientes de
// sincronizar con el servidor. Vive en localStorage para sobrevivir recargas y cortes de red.
const CLAVE = 'reco-sizoo-vacunaciones-pendientes'

export function leerPendientes() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE)) ?? []
  } catch {
    return []
  }
}

function guardar(lista) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(lista))
  } catch {
    // sin almacenamiento disponible (modo privado, cuota llena): la cola solo vive en memoria
  }
}

export function encolar(registro) {
  const lista = [...leerPendientes(), registro]
  guardar(lista)
  return lista
}

export function quitarDeCola(idLocal) {
  const lista = leerPendientes().filter((r) => r.idLocal !== idLocal)
  guardar(lista)
  return lista
}

export const sinConexion = (error) => error?.message === 'No se pudo conectar con el servidor. Verifique que esté en ejecución.'
