import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'

const OPCIONES = [5, 10, 25, 50, 100]

const boton =
  'grid h-10 w-10 place-items-center rounded-lg border border-slate-200 bg-white text-[#595959] transition hover:bg-[#F8FAFC] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00AEEF] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white'

export default function Paginador({ total, desde, porPagina, pagina, totalPaginas, irA, cambiarPorPagina }) {
  if (total === 0) return null
  const hasta = Math.min(desde + porPagina, total)
  const primera = pagina === 1
  const ultima = pagina === totalPaginas

  return (
    <nav aria-label="Paginación" className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 text-sm text-[#595959] sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className="flex items-center gap-2">
          Mostrar
          <select
            value={porPagina}
            onChange={(e) => cambiarPorPagina(Number(e.target.value))}
            className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-2 py-1.5 text-sm outline-none focus:border-[#00AEEF] focus:ring-2 focus:ring-[#00AEEF]/20"
          >
            {OPCIONES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
          por página
        </label>
        <span>
          Mostrando <strong>{desde + 1}</strong>–<strong>{hasta}</strong> de <strong>{total}</strong>
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <button onClick={() => irA(1)} disabled={primera} className={boton} title="Primera página" aria-label="Ir a la primera página">
          <ChevronsLeft size={18} />
        </button>
        <button onClick={() => irA(pagina - 1)} disabled={primera} className={boton} title="Página anterior" aria-label="Página anterior">
          <ChevronLeft size={18} />
        </button>
        <span className="min-w-[110px] px-2 text-center">
          Página <strong>{pagina}</strong> de <strong>{totalPaginas}</strong>
        </span>
        <button onClick={() => irA(pagina + 1)} disabled={ultima} className={boton} title="Página siguiente" aria-label="Página siguiente">
          <ChevronRight size={18} />
        </button>
        <button onClick={() => irA(totalPaginas)} disabled={ultima} className={boton} title="Última página" aria-label="Ir a la última página">
          <ChevronsRight size={18} />
        </button>
      </div>
    </nav>
  )
}
