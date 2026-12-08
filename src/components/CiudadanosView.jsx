import { useEffect, useState } from 'react'
import { Loader2, PawPrint, Pencil, Search, UserPlus } from 'lucide-react'
import { api } from '../api'
import Paginador from './Paginador'
import { usePaginacion } from '../data/usePaginacion'

// CU01.1: padrón de ciudadanos (tutores) con alta y actualización
export default function CiudadanosView({ version, onNuevo, onEditar, onVerMascotas }) {
  const [busqueda, setBusqueda] = useState('')
  const [filas, setFilas] = useState(null)
  const [error, setError] = useState('')
  const pag = usePaginacion(filas)

  useEffect(() => {
    let vigente = true
    const id = setTimeout(() => {
      api
        .listarCiudadanos(busqueda.trim())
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
  }, [busqueda, version])

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-[#595959]">Gestión de Padrón</p>
          <h1 className="text-2xl font-bold text-[#1859A8] sm:text-3xl">Ciudadanos (Tutores)</h1>
        </div>
        <button
          onClick={onNuevo}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00AEEF] px-5 py-3 font-semibold text-white shadow-lg shadow-[#00AEEF]/30 transition hover:brightness-105"
        >
          <UserPlus size={20} /> Registrar Ciudadano
        </button>
      </div>

      <section className="rounded-2xl bg-white shadow-sm ring-1 ring-slate-100">
        <div className="border-b border-slate-100 p-4">
          <label className="relative block sm:w-80">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#595959]/60" />
            <input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por DNI o nombre…"
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 pl-9 pr-3 text-sm text-[#595959] outline-none focus:border-[#00AEEF] focus:ring-2 focus:ring-[#00AEEF]/20"
            />
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm text-[#595959]">
            <thead>
              <tr className="bg-[#1859A8]/5 text-left text-xs uppercase tracking-wider text-[#1859A8]">
                <th className="px-4 py-3 font-semibold">DNI</th>
                <th className="px-4 py-3 font-semibold">Nombre</th>
                <th className="px-4 py-3 font-semibold">Teléfono</th>
                <th className="px-4 py-3 font-semibold">Domicilio</th>
                <th className="px-4 py-3 font-semibold">Mascotas</th>
                <th className="px-4 py-3 text-right font-semibold">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pag.visibles?.map((c) => (
                <tr key={c.dni} className="hover:bg-[#F8FAFC]">
                  <td className="px-4 py-3 font-mono font-semibold text-[#1859A8]">{Number(c.dni).toLocaleString('es-AR')}</td>
                  <td className="px-4 py-3 font-medium">{c.nombre}</td>
                  <td className="px-4 py-3">{c.telefono}</td>
                  <td className="px-4 py-3">{c.domicilio}</td>
                  <td className="px-4 py-3">{c.cantidadMascotas}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <button onClick={() => onVerMascotas(c.dni)} className="rounded-lg p-2 hover:bg-[#00AEEF]/10 hover:text-[#00AEEF]" title="Ver mascotas" aria-label={`Ver mascotas de ${c.nombre}`}>
                        <PawPrint size={17} />
                      </button>
                      <button onClick={() => onEditar(c)} className="rounded-lg p-2 hover:bg-[#00AEEF]/10 hover:text-[#00AEEF]" title="Actualizar datos" aria-label={`Editar ${c.nombre}`}>
                        <Pencil size={17} />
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
          {filas?.length === 0 && <p className="p-8 text-center text-sm text-[#595959]/80">No hay ciudadanos que coincidan con la búsqueda.</p>}
          {error && <p className="p-6 text-center text-sm text-[#EB2227]">{error}</p>}
        </div>
        <Paginador {...pag} />
      </section>
    </div>
  )
}
