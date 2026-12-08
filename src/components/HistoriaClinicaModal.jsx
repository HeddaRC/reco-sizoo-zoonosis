import { useEffect, useState } from 'react'
import { AlertCircle, AlertTriangle, Cat, Check, Clock, Dog, FileSignature, Loader2, Save, Scale, Stethoscope, TrendingDown, TrendingUp } from 'lucide-react'
import Modal from './Modal'
import { api } from '../api'

const inputCls =
  'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-[#595959] outline-none transition focus:border-[#00AEEF] focus:ring-2 focus:ring-[#00AEEF]/20 disabled:bg-[#F8FAFC]'

function Dato({ label, value }) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wider text-white/70">{label}</p>
      <p className="font-semibold text-white">{value}</p>
    </div>
  )
}

// CU02.3 Cargar Historia Clínica. Si el turno ya tiene historia cargada, se muestra en modo solo lectura.
export default function HistoriaClinicaModal({ turno, usuario, catalogos, onClose, onGuardar }) {
  const soloLectura = turno.tieneHistoria
  const [cargando, setCargando] = useState(soloLectura)
  const [horaInicio, setHoraInicio] = useState('')
  const [horaFin, setHoraFin] = useState('')
  const [diagnostico, setDiagnostico] = useState('')
  const [tipoIntervencion, setTipoIntervencion] = useState('')
  const [complicaciones, setComplicaciones] = useState(false)
  const [peso, setPeso] = useState('')
  const [insumos, setInsumos] = useState(() => catalogos.insumos.filter((i) => i.nombre === 'Anestesia').map((i) => i.id))
  const [obs, setObs] = useState('')
  const [veterinario, setVeterinario] = useState(usuario.matricula ? `${usuario.nombre} — ${usuario.matricula}` : '')
  const [firmado, setFirmado] = useState(soloLectura)
  const [intentado, setIntentado] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!soloLectura) return
    api
      .verHistoria(turno.numero)
      .then((h) => {
        setHoraInicio(h.horaInicio)
        setHoraFin(h.horaFin)
        setDiagnostico(h.diagnostico ?? '')
        setTipoIntervencion(h.tipoIntervencion)
        setComplicaciones(h.huboComplicaciones)
        setPeso(h.pesoActual)
        setInsumos(h.insumos.map((i) => i.id))
        setObs(h.observaciones ?? '')
        setVeterinario(h.veterinario)
      })
      .catch((e) => setError(e.message))
      .finally(() => setCargando(false))
  }, [soloLectura, turno.numero])

  const { mascota, tutor } = turno
  const Icon = mascota.especie === 'Felino' ? Cat : Dog
  const diferencia = peso !== '' && !soloLectura ? Number(peso) - mascota.peso : null

  const toggleInsumo = (id) => setInsumos((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))

  // Formato HH:MM: la comparación de strings respeta el orden horario
  const horarioInvalido = horaInicio !== '' && horaFin !== '' && horaFin <= horaInicio

  // A3: datos obligatorios incompletos
  const errores = []
  if (!horaInicio || !horaFin) errores.push('Complete el horario de inicio y de fin.')
  else if (horarioInvalido) errores.push('El horario de fin debe ser posterior al de inicio.')
  if (!tipoIntervencion) errores.push('Seleccione el tipo de intervención.')
  if (peso === '' || !(Number(peso) > 0) || Number(peso) > 100) errores.push('Ingrese un peso actual válido (entre 0,1 y 100 kg).')
  if (!firmado) errores.push('Debe firmar la historia clínica para guardarla.')

  const marca = (cond) => (intentado && cond ? 'border-[#EB2227] focus:border-[#EB2227] focus:ring-[#EB2227]/20' : '')

  const guardar = async () => {
    setIntentado(true)
    setError('')
    if (errores.length) return
    setEnviando(true)
    try {
      await onGuardar(turno, {
        horaInicio,
        horaFin,
        diagnostico: diagnostico.trim(),
        tipoIntervencion,
        huboComplicaciones: complicaciones,
        pesoActual: Number(peso),
        insumos,
        observaciones: obs.trim(),
      })
    } catch (e) {
      setError(e.message)
      setEnviando(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="max-w-3xl"
      title="Historia Clínica Post-quirúrgica"
      subtitle={`Turno N° ${turno.numero} · ${turno.fecha} · ${turno.sede}`}
      icon={FileSignature}
      footer={
        soloLectura ? (
          <button onClick={onClose} className="min-h-[48px] rounded-xl bg-[#1859A8] px-5 py-2.5 text-sm font-semibold text-white">
            Cerrar
          </button>
        ) : (
          <>
            <button
              onClick={onClose}
              className="min-h-[48px] rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-[#595959] hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              onClick={guardar}
              disabled={enviando || cargando}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#00AEEF] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-[#00AEEF]/30 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
            >
              {enviando ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />} Guardar Historia Clínica
            </button>
          </>
        )
      }
    >
      {/* Cabecera fija del paciente */}
      <div className="-mx-6 -mt-5 mb-6 flex flex-wrap items-center gap-x-8 gap-y-3 bg-gradient-to-r from-[#1859A8] to-[#2a6fc0] px-6 py-4">
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-[#1859A8]">
            <Icon size={24} />
          </span>
          <div>
            <p className="text-xl font-bold text-white leading-tight">{mascota.nombre}</p>
            <p className="text-xs text-white/75">Tutor: {tutor.nombre}</p>
          </div>
        </div>
        <Dato label="Especie" value={mascota.especie} />
        <Dato label="Sexo" value={mascota.sexo} />
        <Dato label={soloLectura ? 'Peso actual' : 'Peso previo'} value={`${mascota.peso} kg`} />
        {mascota.microchip && <Dato label="Microchip" value={mascota.microchip} />}
      </div>

      {turno.observaciones && (
        <div className="mb-5 rounded-xl border border-[#FBC02D]/50 bg-[#FBC02D]/10 px-4 py-2.5 text-sm text-[#595959]">
          <span className="font-semibold">Observaciones previas:</span> {turno.observaciones}
        </div>
      )}

      {cargando && (
        <p className="mb-4 flex items-center gap-2 text-sm text-[#595959]/80">
          <Loader2 size={16} className="animate-spin" /> Cargando historia clínica…
        </p>
      )}

      <div className="space-y-6">
        <fieldset className="rounded-xl bg-[#F8FAFC] p-4 ring-1 ring-slate-100">
          <legend className="sr-only">Datos de la intervención</legend>
          <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#1859A8]">
            <Stethoscope size={16} /> Datos de la intervención
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="hora-inicio" className="mb-1.5 block text-sm font-medium text-[#595959]">
                Horario de Inicio
              </label>
              <div className="relative">
                <Clock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#595959]/60" />
                <input
                  id="hora-inicio"
                  type="time"
                  value={horaInicio}
                  disabled={soloLectura}
                  onChange={(e) => setHoraInicio(e.target.value)}
                  className={`${inputCls} pl-9 ${marca(!horaInicio)}`}
                />
              </div>
            </div>
            <div>
              <label htmlFor="hora-fin" className="mb-1.5 block text-sm font-medium text-[#595959]">
                Horario de Fin
              </label>
              <div className="relative">
                <Clock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#595959]/60" />
                <input
                  id="hora-fin"
                  type="time"
                  value={horaFin}
                  disabled={soloLectura}
                  onChange={(e) => setHoraFin(e.target.value)}
                  className={`${inputCls} pl-9 ${horarioInvalido ? 'border-[#EB2227] focus:border-[#EB2227] focus:ring-[#EB2227]/20' : marca(!horaFin)}`}
                />
              </div>
              {horarioInvalido && (
                <p className="mt-1 text-xs text-[#EB2227]">Debe ser posterior al horario de inicio.</p>
              )}
            </div>
            <div>
              <label htmlFor="diagnostico" className="mb-1.5 block text-sm font-medium text-[#595959]">
                Diagnóstico
              </label>
              <input
                id="diagnostico"
                type="text"
                maxLength={80}
                value={diagnostico}
                disabled={soloLectura}
                onChange={(e) => setDiagnostico(e.target.value)}
                placeholder="Ej. Preñez, Piometra, Sano..."
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="tipo-intervencion" className="mb-1.5 block text-sm font-medium text-[#595959]">
                Tipo de Intervención
              </label>
              <select
                id="tipo-intervencion"
                value={tipoIntervencion}
                disabled={soloLectura}
                onChange={(e) => setTipoIntervencion(e.target.value)}
                className={`${inputCls} ${marca(!tipoIntervencion)}`}
              >
                <option value="">Seleccionar…</option>
                {catalogos.tiposIntervencion.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>
          <label
            className={`mt-4 flex items-center justify-between gap-3 rounded-xl border bg-white px-3 py-2.5 text-sm ${
              complicaciones ? 'border-[#EB2227]/40' : 'border-slate-200'
            } ${soloLectura ? '' : 'cursor-pointer'}`}
          >
            <span className="flex items-center gap-2 font-medium text-[#595959]">
              <AlertTriangle size={16} className={complicaciones ? 'text-[#EB2227]' : 'text-[#595959]/60'} />
              Hubo complicaciones
            </span>
            <span className="flex items-center gap-2">
              <span className={`text-xs font-semibold ${complicaciones ? 'text-[#EB2227]' : 'text-[#595959]/70'}`}>
                {complicaciones ? 'Sí' : 'No'}
              </span>
              <input
                type="checkbox"
                role="switch"
                checked={complicaciones}
                disabled={soloLectura}
                onChange={(e) => setComplicaciones(e.target.checked)}
                className="peer sr-only"
              />
              <span className="relative h-6 w-11 rounded-full bg-slate-200 transition peer-checked:bg-[#EB2227] peer-focus-visible:ring-2 peer-focus-visible:ring-[#00AEEF]/40 after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5" />
            </span>
          </label>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="peso" className="mb-1.5 block text-sm font-medium text-[#595959]">
              Peso actual (kg)
            </label>
            <div className="relative">
              <Scale size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#595959]/60" />
              <input
                id="peso"
                type="number"
                step="0.1"
                min="0"
                value={peso}
                disabled={soloLectura}
                onChange={(e) => setPeso(e.target.value)}
                placeholder="0.0"
                className={`${inputCls} pl-9 ${marca(peso === '' || !(Number(peso) > 0))}`}
              />
            </div>
          </div>
          {diferencia !== null && !Number.isNaN(diferencia) && (
            <div className="flex items-end">
              <p className="flex items-center gap-2 rounded-xl bg-[#F8FAFC] px-3 py-2.5 text-sm text-[#595959] ring-1 ring-slate-100">
                {diferencia < 0 ? <TrendingDown size={16} className="text-[#EB2227]" /> : <TrendingUp size={16} className="text-[#6EAE21]" />}
                Variación vs. peso previo:{' '}
                <strong>
                  {diferencia > 0 ? '+' : ''}
                  {diferencia.toFixed(1)} kg
                </strong>
              </p>
            </div>
          )}
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-medium text-[#595959]">Medicación / Insumos utilizados</legend>
          <div className="flex flex-wrap gap-2">
            {catalogos.insumos.map(({ id, nombre }) => {
              const activo = insumos.includes(id)
              return (
                <button
                  key={id}
                  type="button"
                  disabled={soloLectura}
                  onClick={() => toggleInsumo(id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition disabled:cursor-default ${
                    activo
                      ? 'border-[#00AEEF] bg-[#00AEEF] text-white'
                      : 'border-slate-200 bg-white text-[#595959] hover:border-[#00AEEF] hover:text-[#00AEEF]'
                  }`}
                >
                  {activo && <Check size={14} strokeWidth={3} />}
                  {nombre}
                </button>
              )
            })}
          </div>
        </fieldset>

        <div>
          <label htmlFor="obs-cx" className="mb-1.5 block text-sm font-medium text-[#595959]">
            Observaciones de la cirugía
          </label>
          <textarea
            id="obs-cx"
            rows={4}
            value={obs}
            disabled={soloLectura}
            onChange={(e) => setObs(e.target.value)}
            placeholder="Técnica utilizada, complicaciones, indicaciones post-operatorias…"
            className={`${inputCls} resize-none`}
          />
        </div>

        <div className="rounded-xl border-2 border-dashed border-[#1859A8]/25 p-4">
          <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#1859A8]">
            <FileSignature size={16} /> Firma del Veterinario a cargo
          </p>
          <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
            <p className="rounded-xl bg-[#F8FAFC] px-3 py-2.5 text-sm font-medium text-[#595959] ring-1 ring-slate-100">
              {veterinario || 'Solo un veterinario puede firmar la historia clínica.'}
            </p>
            <label className={`flex items-center gap-2 text-sm ${intentado && !firmado ? 'text-[#EB2227]' : 'text-[#595959]'} ${!veterinario ? 'opacity-50' : ''}`}>
              <input
                type="checkbox"
                checked={firmado}
                disabled={!veterinario || soloLectura}
                onChange={(e) => setFirmado(e.target.checked)}
                className="h-4 w-4 accent-[#00AEEF]"
              />
              Firmo y doy conformidad
            </label>
          </div>
          {firmado && veterinario && (
            <p className="mt-3 font-[cursive] text-2xl text-[#1859A8]">{veterinario.split(' — ')[0]}</p>
          )}
        </div>

        {(error || (intentado && errores.length > 0)) && (
          <div role="alert" className="flex items-start gap-3 rounded-xl border border-[#EB2227]/30 bg-[#EB2227]/5 p-3 text-sm text-[#EB2227]">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <ul className="space-y-0.5">{error ? <li>{error}</li> : errores.map((e) => <li key={e}>{e}</li>)}</ul>
          </div>
        )}
      </div>
    </Modal>
  )
}
