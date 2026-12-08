import { useState } from 'react'
import { CalendarCheck, CheckCircle2, Clock, Dog, Cat, Loader2, Plus, Scissors, Search, UserX } from 'lucide-react'
import StatusBadge from './StatusBadge'
import RowActions from './RowActions'
import Paginador from './Paginador'
import { usePaginacion } from '../data/usePaginacion'
import { ESTADOS, ROLES } from '../data/constantes'

const FILTROS = ['Todos', ESTADOS.PROGRAMADO, ESTADOS.EN_QUIROFANO, ESTADOS.REALIZADO, ESTADOS.AUSENTE, ESTADOS.CANCELADO]

function StatCard({ icon: Icon, label, value, accent }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
      <span className={`grid h-11 w-11 place-items-center rounded-xl text-white ${accent}`}>
        <Icon size={20} />
      </span>
      <div>
        <p className="text-2xl font-bold text-[#1859A8] leading-none">{value}</p>
        <p className="mt-1 text-xs font-medium text-[#595959]">{label}</p>
      </div>
    </div>
  )
}

// CU02.2: agenda del día con las acciones de cambio de estado de cada turno
export default function Dashboard({ turnos, fecha, onFecha, usuario, onNuevoTurno, onAction }) {
  const [filtro, setFiltro] = useState('Todos')
  const [busqueda, setBusqueda] = useState('')

  const delDia = turnos ?? []
  const puedeAsignar = [ROLES.ADMIN, ROLES.ADMINISTRATIVO].includes(usuario.rol)

  const visibles = delDia.filter((t) => {
    if (filtro !== 'Todos' && t.estado !== filtro) return false
    const q = busqueda.trim().toLowerCase()
    if (!q) return true
    return [t.mascota.nombre, t.tutor.nombre, t.tutor.dni, String(t.numero)].some((v) => v.toLowerCase().includes(q))
  })

  const pag = usePaginacion(visibles)

  const contar = (estado) => delDia.filter((t) => t.estado === estado).length
  const fechaLarga = new Date(`${fecha}T12:00:00`).toLocaleDateString('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm capitalize text-[#595959]">{fechaLarga}</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#1859A8]">Turnos de Castración</h1>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="flex items-center gap-2 text-sm text-[#595959]">
            Día
            <input
              type="date"
              value={fecha}
              onChange={(e) => e.target.value && onFecha(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-[#595959] outline-none focus:border-[#00AEEF] focus:ring-2 focus:ring-[#00AEEF]/20"
            />
          </label>
          {puedeAsignar && (
            <button
              onClick={onNuevoTurno}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00AEEF] px-5 py-3 font-semibold text-white shadow-lg shadow-[#00AEEF]/30 transition hover:brightness-105 hover:-translate-y-0.5 active:translate-y-0"
            >
              <Plus size={20} strokeWidth={2.5} /> Nuevo Turno
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={CalendarCheck} label="Turnos del día" value={delDia.length} accent="bg-[#1859A8]" />
        <StatCard icon={Scissors} label="En quirófano" value={contar(ESTADOS.EN_QUIROFANO)} accent="bg-[#00AEEF]" />
        <StatCard icon={CheckCircle2} label="Realizadas" value={contar(ESTADOS.REALIZADO)} accent="bg-[#6EAE21]" />
        <StatCard
          icon={UserX}
          label="Ausentes / Cancelados"
          value={contar(ESTADOS.AUSENTE) + contar(ESTADOS.CANCELADO)}
          accent="bg-[#EB2227]"
        />
      </div>

      <section className="rounded-2xl bg-white shadow-sm ring-1 ring-slate-100">
        <div className="flex flex-col gap-4 border-b border-slate-100 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex gap-1 overflow-x-auto -mx-1 px-1">
            {FILTROS.map((f) => (
              <button
                key={f}
                onClick={() => setFiltro(f)}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  filtro === f ? 'bg-[#00AEEF] text-white' : 'text-[#595959] hover:bg-[#F8FAFC]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          <label className="relative block lg:w-72">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#595959]/60" />
            <input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar mascota, tutor o DNI…"
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 pl-9 pr-3 text-sm text-[#595959] outline-none focus:border-[#00AEEF] focus:ring-2 focus:ring-[#00AEEF]/20"
            />
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm text-[#595959]">
            <thead>
              <tr className="bg-[#1859A8]/5 text-left text-xs uppercase tracking-wider text-[#1859A8]">
                <th className="px-4 py-3 font-semibold">N° Turno</th>
                <th className="px-4 py-3 font-semibold">Mascota</th>
                <th className="px-4 py-3 font-semibold">Tutor</th>
                <th className="px-4 py-3 font-semibold">Horario</th>
                <th className="px-4 py-3 font-semibold">Estado</th>
                <th className="px-4 py-3 font-semibold text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pag.visibles.map((t) => {
                const EspecieIcon = t.mascota.especie === 'Felino' ? Cat : Dog
                return (
                  <tr key={t.numero} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3 font-mono font-semibold text-[#1859A8]">#{t.numero}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span className="grid h-9 w-9 place-items-center rounded-full bg-[#00AEEF]/10 text-[#00AEEF]">
                          <EspecieIcon size={18} />
                        </span>
                        <div>
                          <p className="font-semibold">{t.mascota.nombre}</p>
                          <p className="text-xs text-[#595959]/80">
                            {t.mascota.especie} · {t.mascota.sexo}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{t.tutor.nombre}</p>
                      <p className="text-xs text-[#595959]/80">DNI {Number(t.tutor.dni).toLocaleString('es-AR')}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <Clock size={14} className="text-[#595959]/60" /> {t.hora} hs
                      </span>
                      {t.sede && <p className="text-xs text-[#595959]/80">{t.sede}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge estado={t.estado} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <RowActions turno={t} rol={usuario.rol} onAction={onAction} />
                    </td>
                  </tr>
                )
              })}
              {!turnos && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-[#595959]/80">
                    <Loader2 size={18} className="mx-auto animate-spin" />
                  </td>
                </tr>
              )}
              {turnos && visibles.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-[#595959]/80">
                    {delDia.length ? 'No hay turnos que coincidan con el filtro.' : 'No hay turnos asignados para este día.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Paginador {...pag} />
      </section>
    </div>
  )
}
