import { useEffect, useState } from 'react'
import { Loader2, RefreshCw } from 'lucide-react'
import { api } from '../api'
import Paginador from './Paginador'
import { usePaginacion } from '../data/usePaginacion'

const COLORES = {
  ALTA: 'bg-[#6EAE21]/15 text-[#4D7A17]',
  MODIFICACIÓN: 'bg-[#00AEEF]/15 text-[#0277bd]',
  'LOGIN FALLIDO': 'bg-[#EB2227]/15 text-[#EB2227]',
}

// RF19: registro de auditoría con fecha, hora y usuario de cada operación
export default function AuditoriaView() {
  const [filas, setFilas] = useState(null)
  const [error, setError] = useState('')
  const pag = usePaginacion(filas, 25)

  const consultar = () =>
    api
      .auditoria()
      .then(setFilas)
      .catch((e) => {
        setError(e.message)
        setFilas([])
      })

  const cargar = () => {
    setFilas(null)
    consultar()
  }

  useEffect(() => {
    consultar()
  }, [])

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-sm text-[#595959]">Seguridad y Administración</p>
          <h1 className="text-2xl font-bold text-[#1859A8] sm:text-3xl">Auditoría de operaciones</h1>
        </div>
        <button onClick={cargar} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-[#595959] hover:bg-[#F8FAFC]">
          <RefreshCw size={16} /> Actualizar
        </button>
      </div>

      <section className="rounded-2xl bg-white shadow-sm ring-1 ring-slate-100">
        <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm text-[#595959]">
          <thead>
            <tr className="bg-[#1859A8]/5 text-left text-xs uppercase tracking-wider text-[#1859A8]">
              <th className="px-4 py-3 font-semibold">Fecha y hora</th>
              <th className="px-4 py-3 font-semibold">Usuario</th>
              <th className="px-4 py-3 font-semibold">Acción</th>
              <th className="px-4 py-3 font-semibold">Entidad</th>
              <th className="px-4 py-3 font-semibold">Detalle</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pag.visibles?.map((f) => (
              <tr key={f.id}>
                <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs">{f.fechaHora}</td>
                <td className="px-4 py-2.5 font-medium">{f.usuario}</td>
                <td className="px-4 py-2.5">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${COLORES[f.accion] ?? 'bg-slate-100'}`}>{f.accion}</span>
                </td>
                <td className="px-4 py-2.5 font-mono text-xs">
                  {f.entidad}
                  {f.idEntidad ? ` #${f.idEntidad}` : ''}
                </td>
                <td className="px-4 py-2.5">{f.detalle}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        {!filas && (
          <p className="flex items-center justify-center gap-2 p-8 text-sm text-[#595959]/80">
            <Loader2 size={16} className="animate-spin" /> Cargando…
          </p>
        )}
        {error && <p className="p-6 text-center text-sm text-[#EB2227]">{error}</p>}
        <Paginador {...pag} />
      </section>
    </div>
  )
}
