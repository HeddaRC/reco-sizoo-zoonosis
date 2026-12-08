import { useState } from 'react'

// Paginación del lado del cliente para las tablas: el usuario elige cuántas filas ver por página
// y navega con primera / anterior / siguiente / última.
export function usePaginacion(filas, porDefecto = 10) {
  const [porPagina, setPorPagina] = useState(porDefecto)
  const [pagina, setPagina] = useState(1)
  const total = filas?.length ?? 0

  // Si cambia la cantidad de resultados (búsqueda, filtro, recarga) se vuelve a la primera página
  const [totalAnterior, setTotalAnterior] = useState(total)
  if (total !== totalAnterior) {
    setTotalAnterior(total)
    setPagina(1)
  }

  const totalPaginas = Math.max(1, Math.ceil(total / porPagina))
  const actual = Math.min(pagina, totalPaginas)
  const desde = (actual - 1) * porPagina

  return {
    visibles: filas?.slice(desde, desde + porPagina),
    total,
    desde,
    porPagina,
    pagina: actual,
    totalPaginas,
    irA: (n) => setPagina(Math.min(Math.max(1, n), totalPaginas)),
    cambiarPorPagina: (n) => {
      setPorPagina(n)
      setPagina(1)
    },
  }
}
