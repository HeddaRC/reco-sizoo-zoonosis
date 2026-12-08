import { useEffect, useState } from 'react'
import { Cat, ClipboardList, Dog, Loader2, PawPrint, PencilLine, Plus, Search, ShieldAlert } from 'lucide-react'
import { api } from '../api'
import { edadTexto, formatoFecha } from '../data/formulario'
import Paginador from './Paginador'
import { usePaginacion } from '../data/usePaginacion'

// CU01.2: todas las mascotas del padrón, con búsqueda libre por mascota, microchip o tutor
export default function MascotasView({ dniInicial = '', version, onNuevaMascota, onEditarMascota, onVerHistorial }) {
  const [busqueda, setBusqueda] = useState(dniInicial)
  const [filas, setFilas] = useState(null)
  const [error, setError] = useState('')
  const pag = usePaginacion(filas)

  useEffect(() => {
    let vigente = true
    const id = setTimeout(() => {
      api
        .listarMascotas(busqueda.trim())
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
          <h1 className="text-2xl font-bold text-[#1859A8] sm:text-3xl">Mascotas</h1>
        </div>
        <button
          onClick={() => onNuevaMascota()}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00AEEF] px-5 py-3 font-semibold text-white shadow-lg shadow-[#00AEEF]/30 transition hover:brightness-105"
        >
          <Plus size={20} /> Registrar Mascota
        </button>
      </div>

      <section className="rounded-2xl bg-white shadow-sm ring-1 ring-slate-100">
        <div className="border-b border-slate-100 p-4">
          <label className="relative block sm:w-96">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#595959]/60" />
            <input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por mascota, microchip, tutor o DNI…"
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 pl-9 pr-3 text-sm text-[#595959] outline-none focus:border-[#00AEEF] focus:ring-2 focus:ring-[#00AEEF]/20"
              autoFocus
            />
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm text-[#595959]">
            <thead>
              <tr className="bg-[#1859A8]/5 text-left text-xs uppercase tracking-wider text-[#1859A8]">
                <th className="px-4 py-3 font-semibold">Mascota</th>
                <th className="px-4 py-3 font-semibold">Tutor</th>
                <th className="px-4 py-3 font-semibold">Nacimiento</th>
                <th className="px-4 py-3 font-semibold">Peso</th>
                <th className="px-4 py-3 font-semibold">Microchip</th>
                <th className="px-4 py-3 font-semibold">Situación</th>
                <th className="px-4 py-3 font-semibold text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pag.visibles?.map((m) => {
                const Icono = m.especie === 'Felino' ? Cat : Dog
                return (
                  <tr key={m.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span className="grid h-9 w-9 place-items-center rounded-full bg-[#00AEEF]/10 text-[#00AEEF]">
                          <Icono size={18} />
                        </span>
                        <div>
                          <p className="font-semibold">{m.nombre}</p>
                          <p className="text-xs text-[#595959]/80">
                            {m.especie} · {m.sexo}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{m.tutor.nombre}</p>
                      <p className="text-xs text-[#595959]/80">DNI {Number(m.tutor.dni).toLocaleString('es-AR')}</p>
                    </td>
                    <td className="px-4 py-3">
                      {formatoFecha(m.fechaNacimiento)}
                      <p className="text-xs text-[#595959]/80">{edadTexto(m.edadMeses)}</p>
                    </td>
                    <td className="px-4 py-3">{m.peso} kg</td>
                    <td className="px-4 py-3 font-mono text-xs">{m.microchip ?? '—'}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${m.castrado ? 'bg-[#6EAE21]/15 text-[#4D7A17]' : 'bg-slate-100'}`}>
                          {m.castrado ? 'Castrado/a' : 'Sin castrar'}
                        </span>
                        {m.esPPP && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#EB2227]/10 px-2.5 py-0.5 text-xs font-semibold text-[#EB2227]">
                            <ShieldAlert size={12} /> PPP
                          </span>
                        )}
                        {m.turnoActivo && (
                          <span className="rounded-full bg-[#FBC02D]/20 px-2.5 py-0.5 text-xs font-semibold">Turno N° {m.turnoActivo.numero}</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        <button
                          onClick={() => onVerHistorial(m)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-[#595959] hover:bg-[#F8FAFC]"
                        >
                          <ClipboardList size={14} /> Historial
                        </button>
                        <button
                          onClick={() => onEditarMascota(m.tutor, m)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-[#595959] hover:bg-[#F8FAFC]"
                        >
                          <PencilLine size={14} /> Editar
                        </button>
                      </div>
                    </td>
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
              <PawPrint size={22} className="text-[#595959]/50" />
              No hay mascotas que coincidan con la búsqueda.
            </p>
          )}
          {error && <p className="p-6 text-center text-sm text-[#EB2227]">{error}</p>}
        </div>
        <Paginador {...pag} />
      </section>
    </div>
  )
}
