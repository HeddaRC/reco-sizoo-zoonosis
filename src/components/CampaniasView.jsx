import { useEffect, useState } from 'react'
import { Loader2, Pencil, Plus, Syringe } from 'lucide-react'
import { api } from '../api'
import { ESTADOS_CAMPANIA, ROLES } from '../data/constantes'
import { formatoFecha } from '../data/formulario'
import Paginador from './Paginador'
import { usePaginacion } from '../data/usePaginacion'

const COLOR_ESTADO = {
  [ESTADOS_CAMPANIA.PLANIFICADA]: 'bg-slate-100 text-[#595959]',
  [ESTADOS_CAMPANIA.EN_CURSO]: 'bg-[#6EAE21]/15 text-[#4D7A17]',
  [ESTADOS_CAMPANIA.FINALIZADA]: 'bg-[#1859A8]/10 text-[#1859A8]',
  [ESTADOS_CAMPANIA.CANCELADA]: 'bg-[#EB2227]/10 text-[#EB2227]',
}

// CU03.1: alta y seguimiento de campañas de vacunación en terreno
export default function CampaniasView({ usuario, version, onNueva, onEditar }) {
  const [filas, setFilas] = useState(null)
  const [error, setError] = useState('')
  const pag = usePaginacion(filas)

  useEffect(() => {
    api
      .listarCampanias()
      .then((r) => {
        setFilas(r)
        setError('')
      })
      .catch((e) => {
        setError(e.message)
        setFilas([])
      })
  }, [version])

  const puedeEditar = usuario.rol === ROLES.ADMIN

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-[#595959]">Gestión de Campañas</p>
          <h1 className="text-2xl font-bold text-[#1859A8] sm:text-3xl">Campañas de Vacunación</h1>
        </div>
        {puedeEditar && (
          <button
            onClick={onNueva}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00AEEF] px-5 py-3 font-semibold text-white shadow-lg shadow-[#00AEEF]/30 transition hover:brightness-105"
          >
            <Plus size={20} /> Nueva Campaña
          </button>
        )}
      </div>

      <section className="rounded-2xl bg-white shadow-sm ring-1 ring-slate-100">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-sm text-[#595959]">
            <thead>
              <tr className="bg-[#1859A8]/5 text-left text-xs uppercase tracking-wider text-[#1859A8]">
                <th className="px-4 py-3 font-semibold">Campaña</th>
                <th className="px-4 py-3 font-semibold">Lugar</th>
                <th className="px-4 py-3 font-semibold">Fechas</th>
                <th className="px-4 py-3 font-semibold">Personal a cargo</th>
                <th className="px-4 py-3 font-semibold">Dosis aplicadas</th>
                <th className="px-4 py-3 font-semibold">Estado</th>
                {puedeEditar && <th className="px-4 py-3 text-right font-semibold">Acciones</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pag.visibles?.map((c) => {
                const pct = Math.min(100, Math.round((c.dosisAplicadas / c.metaDosis) * 100))
                return (
                  <tr key={c.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3">
                      <p className="font-semibold">{c.nombre}</p>
                      <p className="text-xs text-[#595959]/80">
                        {c.especie} · Lote {c.loteDosis || '—'}
                      </p>
                    </td>
                    <td className="px-4 py-3">{c.lugar}</td>
                    <td className="px-4 py-3 text-xs">
                      {formatoFecha(c.fechaInicio)} – {formatoFecha(c.fechaFin)}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {c.personal.length === 0 ? '—' : c.personal.map((p) => p.nombre).join(', ')}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-[#00AEEF]" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="whitespace-nowrap text-xs font-semibold">
                          {c.dosisAplicadas} / {c.metaDosis}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${COLOR_ESTADO[c.estado] ?? 'bg-slate-100'}`}>{c.estado}</span>
                    </td>
                    {puedeEditar && (
                      <td className="px-4 py-3">
                        <div className="flex justify-end">
                          <button
                            onClick={() => onEditar(c)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-[#595959] hover:bg-[#F8FAFC]"
                          >
                            <Pencil size={14} /> Editar
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!filas && !error && (
            <p className="flex items-center justify-center gap-2 p-8 text-sm text-[#595959]/80">
              <Loader2 size={16} className="animate-spin" /> Cargando…
            </p>
          )}
          {filas?.length === 0 && (
            <p className="flex flex-col items-center gap-2 p-8 text-center text-sm text-[#595959]/80">
              <Syringe size={22} className="text-[#595959]/50" />
              Todavía no hay campañas configuradas.
            </p>
          )}
          {error && <p className="p-6 text-center text-sm text-[#EB2227]">{error}</p>}
        </div>
        <Paginador {...pag} />
      </section>
    </div>
  )
}
