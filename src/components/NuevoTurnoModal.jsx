import { useEffect, useState } from 'react'
import { AlertCircle, CalendarPlus, CheckCircle2, Loader2, Search } from 'lucide-react'
import Modal from './Modal'
import { api } from '../api'
import { hoyISO } from '../data/constantes'

const SUGERENCIAS = ['En celo', 'Ayuno confirmado', 'Preñez sospechada', 'Agresivo / requiere bozal', 'Vacunas al día']

// Horarios de quirófano: de 07:00 a 13:00 cada 15 minutos
const HORARIOS = Array.from({ length: 25 }, (_, i) => {
  const min = 7 * 60 + i * 15
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
})

const inputCls =
  'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-[#595959] outline-none transition focus:border-[#00AEEF] focus:ring-2 focus:ring-[#00AEEF]/20'

const selectCls = `${inputCls} disabled:cursor-not-allowed disabled:bg-[#F8FAFC] disabled:text-[#595959]/60`

function Label({ children, htmlFor }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-[#595959]">
      {children} <span className="text-[#EB2227]">*</span>
    </label>
  )
}

function Alerta({ children }) {
  return (
    <div role="alert" className="flex items-start gap-3 rounded-xl border border-[#EB2227]/30 bg-[#EB2227]/5 p-3 text-sm text-[#EB2227]">
      <AlertCircle size={18} className="mt-0.5 shrink-0" />
      <p>{children}</p>
    </div>
  )
}

// RF05.3: motivo por el que una mascota no puede recibir turno
function impedimento(m) {
  if (m.castrado) return 'ya castrado/a'
  if (m.edadMeses < 6) return `${m.edadMeses} meses, menor a 6`
  if (m.turnoActivo) return `turno N° ${m.turnoActivo.numero} ${m.turnoActivo.estado}`
  return null
}

const esFinDeSemana = (iso) => [0, 6].includes(new Date(`${iso}T12:00:00`).getDay())

// CU02.1 Asignar Turno de Castración
export default function NuevoTurnoModal({ sedes, dniInicial = '', onClose, onConfirm }) {
  const [dni, setDni] = useState(dniInicial)
  const [buscando, setBuscando] = useState(Boolean(dniInicial))
  const [tutor, setTutor] = useState(null)
  const [errorBusqueda, setErrorBusqueda] = useState('')
  const [mascotaId, setMascotaId] = useState('')
  const [sedeId, setSedeId] = useState('')
  const [fecha, setFecha] = useState(hoyISO())
  const [hora, setHora] = useState('')
  const [agenda, setAgenda] = useState(null)
  const [observaciones, setObservaciones] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  const mostrarTutor = (encontrado) => {
    setTutor(encontrado)
    const aptas = encontrado.mascotas.filter((m) => !impedimento(m))
    if (aptas.length === 1) setMascotaId(String(aptas[0].id))
  }

  const buscar = async (e) => {
    e?.preventDefault()
    const limpio = dni.replace(/\D/g, '')
    setTutor(null)
    setMascotaId('')
    setError('')
    if (!/^\d{7,8}$/.test(limpio)) return setErrorBusqueda('El DNI debe tener 7 u 8 dígitos, sin puntos.')
    setErrorBusqueda('')
    setBuscando(true)
    try {
      mostrarTutor(await api.buscarCiudadano(limpio))
    } catch (err) {
      setErrorBusqueda(err.message) // A1: DNI no encontrado
    } finally {
      setBuscando(false)
    }
  }

  // Si viene de "Reprogramar", se busca al tutor automáticamente
  useEffect(() => {
    if (!dniInicial) return
    api
      .buscarCiudadano(dniInicial)
      .then(mostrarTutor)
      .catch((err) => setErrorBusqueda(err.message))
      .finally(() => setBuscando(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // <<include>> verificación de disponibilidad de cupo (RF05.1)
  useEffect(() => {
    if (!sedeId || !fecha) return
    let vigente = true
    api
      .agenda(sedeId, fecha)
      .then((a) => vigente && setAgenda(a))
      .catch(() => vigente && setAgenda(null))
    return () => {
      vigente = false
    }
  }, [sedeId, fecha])

  const agendaActual = sedeId && fecha ? agenda : null
  const sinCupo = agendaActual && (!agendaActual.configurada || agendaActual.cuposDisponibles <= 0)
  const ocupados = agendaActual?.horariosOcupados ?? []

  const faltantes = []
  if (!tutor) faltantes.push('buscar al tutor')
  else if (!mascotaId) faltantes.push('seleccionar la mascota')
  if (!sedeId) faltantes.push('la sede')
  if (!fecha) faltantes.push('la fecha')
  if (!hora) faltantes.push('el horario')

  const confirmar = async () => {
    setError('')
    if (faltantes.length) return setError(`Falta completar: ${faltantes.join(', ')}.`)
    if (fecha < hoyISO()) return setError('La fecha del turno no puede ser anterior a hoy.')
    if (esFinDeSemana(fecha)) return setError('Los operativos de castración se realizan de lunes a viernes.')
    if (sinCupo) return setError('No quedan cupos disponibles en esa sede para la fecha elegida. Elija otra fecha o sede.')
    setEnviando(true)
    try {
      await onConfirm({ mascotaId: Number(mascotaId), sedeId: Number(sedeId), fecha, hora, observaciones })
    } catch (err) {
      setError(err.message)
      setEnviando(false)
    }
  }

  const agregarSugerencia = (s) => setObservaciones((prev) => (prev.includes(s) ? prev : prev ? `${prev}. ${s}` : s))

  return (
    <Modal
      open
      onClose={onClose}
      title="Asignar Turno de Castración"
      subtitle="Complete los datos para reservar el quirófano"
      icon={CalendarPlus}
      footer={
        <>
          <button
            onClick={onClose}
            className="min-h-[48px] rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-[#595959] hover:bg-slate-50"
          >
            Cancelar
          </button>
          <button
            onClick={confirmar}
            disabled={enviando}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#00AEEF] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-[#00AEEF]/30 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
          >
            {enviando ? <Loader2 size={18} className="animate-spin" /> : <CheckCircle2 size={18} />} Confirmar Turno
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <form onSubmit={buscar} noValidate>
          <Label htmlFor="dni">DNI del Tutor</Label>
          <div className="flex gap-2">
            <input
              id="dni"
              inputMode="numeric"
              maxLength={10}
              value={dni}
              onChange={(e) => setDni(e.target.value)}
              placeholder="Ej: 30125478"
              className={inputCls}
              autoFocus
            />
            <button
              type="submit"
              disabled={buscando || !dni.trim()}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#1859A8] px-4 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50"
            >
              {buscando ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
              <span className="hidden sm:inline">Buscar</span>
            </button>
          </div>
        </form>

        {errorBusqueda && <Alerta>{errorBusqueda}</Alerta>}

        {tutor && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-[#F8FAFC] px-4 py-3 text-sm ring-1 ring-slate-100">
            <CheckCircle2 size={16} className="shrink-0 text-[#6EAE21]" />
            <span className="font-semibold text-[#1859A8]">{tutor.nombre}</span>
            <span className="text-[#595959]/80">
              · Tel. {tutor.telefono} · {tutor.domicilio}
            </span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="mascota">Mascota</Label>
            <select id="mascota" value={mascotaId} disabled={!tutor} onChange={(e) => setMascotaId(e.target.value)} className={selectCls}>
              <option value="">{tutor ? 'Seleccionar mascota…' : 'Primero busque al tutor'}</option>
              {tutor?.mascotas.map((m) => {
                const motivo = impedimento(m)
                return (
                  <option key={m.id} value={m.id} disabled={Boolean(motivo)}>
                    {m.nombre} — {m.especie}, {m.sexo}, {m.edadMeses} meses{motivo ? ` (no apta: ${motivo})` : ''}
                  </option>
                )
              })}
            </select>
            {tutor && tutor.mascotas.every((m) => impedimento(m)) && (
              <p className="mt-1 text-xs text-[#EB2227]">Ninguna mascota de este tutor cumple las condiciones para castración.</p>
            )}
          </div>
          <div>
            <Label htmlFor="sede">Sede Quirúrgica</Label>
            <select
              id="sede"
              value={sedeId}
              onChange={(e) => {
                setSedeId(e.target.value)
                setHora('')
              }}
              className={selectCls}
            >
              <option value="">Seleccionar sede…</option>
              {sedes.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nombre} ({s.tipo})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="fecha">Fecha</Label>
            <input
              id="fecha"
              type="date"
              value={fecha}
              min={hoyISO()}
              onChange={(e) => {
                setFecha(e.target.value)
                setHora('')
              }}
              className={inputCls}
            />
          </div>
          <div>
            <Label htmlFor="hora">Horario</Label>
            <select id="hora" value={hora} disabled={!sedeId || !fecha || sinCupo} onChange={(e) => setHora(e.target.value)} className={selectCls}>
              <option value="">{sedeId ? 'Seleccionar horario…' : 'Primero elija la sede'}</option>
              {HORARIOS.map((h) => (
                <option key={h} value={h} disabled={ocupados.includes(h)}>
                  {h} hs{ocupados.includes(h) ? ' (ocupado)' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        {agendaActual &&
          (sinCupo ? (
            <Alerta>
              {esFinDeSemana(fecha) || !agendaActual.configurada
                ? 'No hay agenda quirúrgica para esa fecha (los operativos son de lunes a viernes).'
                : 'Cupo agotado para esa sede y fecha. Elija otra fecha o sede.'}
            </Alerta>
          ) : (
            <p className="flex items-center gap-2 rounded-xl bg-[#6EAE21]/10 px-4 py-2.5 text-sm text-[#4D7A17]">
              <CheckCircle2 size={16} /> Cupos disponibles: <strong>{agendaActual.cuposDisponibles}</strong> de {agendaActual.cupoTotal}
            </p>
          ))}

        <div>
          <label htmlFor="obs" className="mb-1.5 block text-sm font-medium text-[#595959]">
            Observaciones previas
          </label>
          <textarea
            id="obs"
            rows={3}
            maxLength={300}
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            placeholder='Ej: "En celo", medicación habitual, alergias…'
            className={`${inputCls} resize-none`}
          />
          <div className="mt-2 flex flex-wrap gap-2">
            {SUGERENCIAS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => agregarSugerencia(s)}
                className="rounded-full border border-slate-200 px-3 py-1 text-xs text-[#595959] hover:border-[#00AEEF] hover:text-[#00AEEF]"
              >
                + {s}
              </button>
            ))}
          </div>
        </div>

        {error && <Alerta>{error}</Alerta>}
      </div>
    </Modal>
  )
}
