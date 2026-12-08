import { useEffect, useState } from 'react'
import { Cat, ClipboardPen, Dog, Eye, Loader2, Lock, Search } from 'lucide-react'
import StatusBadge from './StatusBadge'
import { api } from '../api'
import { ESTADOS, ROLES } from '../data/constantes'

function Fila({ turno, children }) {
  const EspecieIcon = turno.mascota.especie === 'Felino' ? Cat : Dog
  return (
    <li className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-full bg-[#00AEEF]/10 text-[#00AEEF]">
          <EspecieIcon size={18} />
        </span>
        <div>
          <p className="font-semibold text-[#595959]">
            {turno.mascota.nombre} <span className="font-mono text-xs text-[#1859A8]">#{turno.numero}</span>
          </p>
          <p className="text-xs text-[#595959]/80">
            {turno.mascota.especie} · {turno.tutor.nombre} (DNI {turno.tutor.dni}) · {turno.fecha.split('-').reverse().join('/')}{' '}
            {turno.hora} hs
          </p>
          <p className="font-mono text-[11px] text-[#595959]/70">Microchip {turno.mascota.microchip ?? 'sin registrar'}</p>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <StatusBadge estado={turno.estado} />
        {children}
      </div>
    </li>
  )
}

function Seccion({ titulo, vacio, items, render }) {
  return (
    <section className="rounded-2xl bg-white shadow-sm ring-1 ring-slate-100">
      <h2 className="border-b border-slate-100 px-4 py-3 font-semibold text-[#1859A8]">
        {titulo} ({items.length})
      </h2>
      <ul className="divide-y divide-slate-100">
        {items.map(render)}
        {items.length === 0 && <li className="p-6 text-center text-sm text-[#595959]/80">{vacio}</li>}
      </ul>
    </section>
  )
}

// CU02.3: el veterinario busca al animal y solo puede cargar la historia de cirugías finalizadas
// RF04: búsqueda por microchip, nombre o DNI del tutor sobre todas las cirugías registradas
export default function HistoriasView({ usuario, version, onAbrir }) {
  const [busqueda, setBusqueda] = useState('')
  const [turnos, setTurnos] = useState(null)
  const [error, setError] = useState('')
  const esVeterinario = usuario.rol === ROLES.VETERINARIO

  useEffect(() => {
    let vigente = true
    const id = setTimeout(() => {
      api
        .buscarTurnos(busqueda.trim())
        .then((r) => {
          if (!vigente) return
          setTurnos(r)
          setError('')
        })
        .catch((e) => vigente && setError(e.message))
    }, 250)
    return () => {
      vigente = false
      clearTimeout(id)
    }
  }, [busqueda, version])

  const filtrados = turnos ?? []

  const pendientes = filtrados.filter((t) => t.estado === ESTADOS.REALIZADO && !t.tieneHistoria)
  const enProceso = filtrados.filter((t) => t.estado === ESTADOS.PROGRAMADO || t.estado === ESTADOS.EN_QUIROFANO)
  const cargadas = filtrados.filter((t) => t.tieneHistoria)

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-[#595959]">Registro post-quirúrgico</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#1859A8]">Historias Clínicas</h1>
      </div>

      <label className="relative block">
        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#595959]/60" />
        <input
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar animal por Microchip, Nombre o DNI..."
          className="w-full rounded-2xl border border-slate-200 bg-white py-3.5 pl-11 pr-4 text-[#595959] shadow-sm outline-none focus:border-[#00AEEF] focus:ring-2 focus:ring-[#00AEEF]/20"
          autoFocus
        />
      </label>

      {error && <p className="text-sm text-[#EB2227]">{error}</p>}
      {!turnos && !error && (
        <p className="flex items-center gap-2 text-sm text-[#595959]/80">
          <Loader2 size={16} className="animate-spin" /> Buscando…
        </p>
      )}
      {turnos && busqueda.trim() && filtrados.length === 0 && (
        <p className="rounded-xl bg-[#FBC02D]/10 px-4 py-3 text-sm text-[#595959]">
          No se encontró ningún animal con cirugías para «{busqueda.trim()}». Pruebe con otro microchip, nombre o DNI.
        </p>
      )}

      <Seccion
        titulo="Pendientes de carga"
        vacio="No hay cirugías realizadas pendientes de historia clínica."
        items={pendientes}
        render={(t) => (
          <Fila key={t.numero} turno={t}>
            {esVeterinario ? (
              <button
                onClick={() => onAbrir(t)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#00AEEF] px-4 py-2 text-sm font-semibold text-white transition hover:brightness-105"
              >
                <ClipboardPen size={16} /> Cargar Historia
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs text-[#595959]/70">
                <Lock size={14} /> Solo veterinarios
              </span>
            )}
          </Fila>
        )}
      />

      <Seccion
        titulo="Cirugías en proceso"
        vacio="No hay cirugías en proceso."
        items={enProceso}
        render={(t) => (
          <Fila key={t.numero} turno={t}>
            <span
              className="inline-flex items-center gap-1.5 text-xs text-[#595959]/70"
              title="Disponible cuando la cirugía esté Realizada"
            >
              <Lock size={14} /> Requiere cirugía finalizada
            </span>
          </Fila>
        )}
      />

      <Seccion
        titulo="Finalizadas"
        vacio="Aún no hay historias cargadas."
        items={cargadas}
        render={(t) => (
          <Fila key={t.numero} turno={t}>
            <button
              onClick={() => onAbrir(t)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-[#595959] transition hover:bg-[#F8FAFC]"
            >
              <Eye size={16} /> Ver
            </button>
          </Fila>
        )}
      />
    </div>
  )
}
