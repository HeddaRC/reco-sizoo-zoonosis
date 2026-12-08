import { useEffect, useState } from 'react'
import { Loader2, Megaphone, Plus, Search, UserCheck } from 'lucide-react'
import { api } from '../api'
import { ESTADOS_DENUNCIA, ROLES } from '../data/constantes'
import { formatoFecha } from '../data/formulario'
import Paginador from './Paginador'
import { usePaginacion } from '../data/usePaginacion'

const COLOR_ESTADO = {
  [ESTADOS_DENUNCIA.PENDIENTE]: 'bg-[#FBC02D]/20 text-[#92600a]',
  [ESTADOS_DENUNCIA.NOTIFICADO]: 'bg-[#00AEEF]/15 text-[#0277bd]',
  [ESTADOS_DENUNCIA.CERRADO]: 'bg-[#6EAE21]/15 text-[#4D7A17]',
}

// CU04 Gestión de Denuncias: listado de tickets con filtro por estado y búsqueda libre
export default function DenunciasView({ usuario, version, onNuevo, onAbrir }) {
  const [estado, setEstado] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [filas, setFilas] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let vigente = true
    const id = setTimeout(() => {
      api
        .listarDenuncias({ estado, q: busqueda.trim() })
        .then((r) => {
          if (!vigente) return
          setFilas(r)
          setError('')
        })
        .catch((e) => vigente && setError(e.message))
    }, 250)
    return () => {
      vigente = false
      clearTimeout(id)
    }
  }, [estado, busqueda, version])

  const puedeCrear = usuario.rol === ROLES.ADMIN || usuario.rol === ROLES.ADMINISTRATIVO
  const pag = usePaginacion(filas)

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-[#595959]">Gestión de Denuncias</p>
          <h1 className="text-2xl font-bold text-[#1859A8] sm:text-3xl">Reclamos y Denuncias</h1>
        </div>
        {puedeCrear && (
          <button
            onClick={onNuevo}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00AEEF] px-5 py-3 font-semibold text-white shadow-lg shadow-[#00AEEF]/30 transition hover:brightness-105"
          >
            <Plus size={20} /> Nuevo Ticket
          </button>
        )}
      </div>

      <section className="rounded-2xl bg-white shadow-sm ring-1 ring-slate-100">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row">
          <label className="relative block flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#595959]/60" />
            <input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por descripción, dirección o denunciante…"
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 pl-9 pr-3 text-sm text-[#595959] outline-none focus:border-[#00AEEF] focus:ring-2 focus:ring-[#00AEEF]/20"
            />
          </label>
          <select
            value={estado}
            onChange={(e) => setEstado(e.target.value)}
            className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-[#595959] outline-none focus:border-[#00AEEF] focus:ring-2 focus:ring-[#00AEEF]/20 sm:w-48"
          >
            <option value="">Todos los estados</option>
            {Object.values(ESTADOS_DENUNCIA).map((e) => (
              <option key={e}>{e}</option>
            ))}
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm text-[#595959]">
            <thead>
              <tr className="bg-[#1859A8]/5 text-left text-xs uppercase tracking-wider text-[#1859A8]">
                <th className="px-4 py-3 font-semibold">Caso</th>
                <th className="px-4 py-3 font-semibold">Motivo</th>
                <th className="px-4 py-3 font-semibold">Dirección</th>
                <th className="px-4 py-3 font-semibold">Denunciante</th>
                <th className="px-4 py-3 font-semibold">Inspector</th>
                <th className="px-4 py-3 font-semibold">Estado</th>
                <th className="px-4 py-3 text-right font-semibold">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pag.visibles?.map((d) => (
                <tr key={d.id} className="hover:bg-[#F8FAFC]">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#1859A8]">N° {d.id}</p>
                    <p className="text-xs text-[#595959]/80">
                      {formatoFecha(d.fechaHora)} · {d.canal}
                    </p>
                  </td>
                  <td className="px-4 py-3">{d.motivo}</td>
                  <td className="px-4 py-3">{d.direccion}</td>
                  <td className="px-4 py-3">{d.denunciante?.nombre ?? <span className="text-[#595959]/60">Anónimo</span>}</td>
                  <td className="px-4 py-3">
                    {d.inspector ? (
                      <span className="inline-flex items-center gap-1.5">
                        <UserCheck size={14} className="text-[#6EAE21]" /> {d.inspector.nombre}
                      </span>
                    ) : (
                      <span className="text-[#595959]/60">Sin asignar</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${COLOR_ESTADO[d.estado] ?? 'bg-slate-100'}`}>{d.estado}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end">
                      <button
                        onClick={() => onAbrir(d)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-[#595959] hover:bg-[#F8FAFC]"
                      >
                        Ver seguimiento
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!filas && !error && (
            <p className="flex items-center justify-center gap-2 p-8 text-sm text-[#595959]/80">
              <Loader2 size={16} className="animate-spin" /> Cargando…
            </p>
          )}
          {filas?.length === 0 && (
            <p className="flex flex-col items-center gap-2 p-8 text-center text-sm text-[#595959]/80">
              <Megaphone size={22} className="text-[#595959]/50" />
              No hay denuncias que coincidan con la búsqueda.
            </p>
          )}
          {error && <p className="p-6 text-center text-sm text-[#EB2227]">{error}</p>}
        </div>
        <Paginador {...pag} />
      </section>
    </div>
  )
}
