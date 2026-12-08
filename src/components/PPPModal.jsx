import { useState } from 'react'
import { CheckCircle2, ImagePlus, Loader2, Save, Search, ShieldAlert, X } from 'lucide-react'
import Modal from './Modal'
import { api } from '../api'
import { hoyISO } from '../data/constantes'
import { Alerta, BotonesModal, Campo } from './form'
import { conError, inputCls } from '../data/formulario'

const MAX_FOTOS = 3
const MAX_BYTES = 2 * 1024 * 1024
const TIPOS = ['image/jpeg', 'image/png', 'image/webp']

// La vacuna antirrábica está al día si se aplicó en los últimos 12 meses
const haceUnAnio = () => {
  const d = new Date(`${hoyISO()}T12:00:00`)
  d.setFullYear(d.getFullYear() - 1)
  return d.toISOString().slice(0, 10)
}

const leerArchivo = (archivo) =>
  new Promise((resolve, reject) => {
    const lector = new FileReader()
    lector.onload = () => resolve({ nombre: archivo.name, dataUrl: lector.result })
    lector.onerror = () => reject(new Error(`No se pudo leer ${archivo.name}.`))
    lector.readAsDataURL(archivo)
  })

function impedimento(m) {
  if (m.especie !== 'Canino') return 'no es canino'
  if (m.esPPP) return 'ya registrado'
  return null
}

// CU01.3 Registrar PPP (RF03): fotografías, vacunación al día y microchip unívoco
export default function PPPModal({ onClose, onGuardar }) {
  const [dni, setDni] = useState('')
  const [buscando, setBuscando] = useState(false)
  const [tutor, setTutor] = useState(null)
  const [errorBusqueda, setErrorBusqueda] = useState('')
  const [mascotaId, setMascotaId] = useState('')
  const [microchip, setMicrochip] = useState('')
  const [raza, setRaza] = useState('')
  const [fechaVacuna, setFechaVacuna] = useState('')
  const [observaciones, setObservaciones] = useState('')
  const [fotos, setFotos] = useState([])
  const [errorFotos, setErrorFotos] = useState('')
  const [intentado, setIntentado] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  const buscar = async (e) => {
    e.preventDefault()
    const limpio = dni.replace(/\D/g, '')
    setTutor(null)
    setMascotaId('')
    if (!/^\d{7,8}$/.test(limpio)) return setErrorBusqueda('El DNI debe tener 7 u 8 dígitos, sin puntos.')
    setErrorBusqueda('')
    setBuscando(true)
    try {
      setTutor(await api.buscarCiudadano(limpio))
    } catch (err) {
      setErrorBusqueda(err.message)
    } finally {
      setBuscando(false)
    }
  }

  const elegirMascota = (id) => {
    setMascotaId(id)
    setMicrochip(tutor.mascotas.find((m) => String(m.id) === id)?.microchip ?? '')
  }

  const agregarFotos = async (e) => {
    const archivos = [...e.target.files]
    e.target.value = ''
    setErrorFotos('')
    if (fotos.length + archivos.length > MAX_FOTOS) return setErrorFotos(`Puede adjuntar hasta ${MAX_FOTOS} fotografías.`)
    const invalido = archivos.find((a) => !TIPOS.includes(a.type))
    if (invalido) return setErrorFotos(`${invalido.name} no es una imagen JPG, PNG o WEBP.`)
    const pesado = archivos.find((a) => a.size > MAX_BYTES)
    if (pesado) return setErrorFotos(`${pesado.name} supera los 2 MB.`)
    try {
      const leidas = await Promise.all(archivos.map(leerArchivo))
      setFotos((prev) => [...prev, ...leidas])
    } catch (err) {
      setErrorFotos(err.message)
    }
  }

  const errores = {}
  if (!tutor) errores.tutor = 'Busque al tutor.'
  else if (!mascotaId) errores.mascota = 'Seleccione el canino a empadronar.'
  if (!/^\d{15}$/.test(microchip.replace(/\s/g, ''))) errores.microchip = 'El microchip es obligatorio y debe tener 15 dígitos.'
  if (raza.trim().length < 3) errores.raza = 'Ingrese la raza.'
  if (!fechaVacuna) errores.fechaVacuna = 'Ingrese la fecha de la última vacuna antirrábica.'
  else if (fechaVacuna > hoyISO()) errores.fechaVacuna = 'No puede ser una fecha futura.'
  else if (fechaVacuna <= haceUnAnio()) errores.fechaVacuna = 'Vacuna vencida (más de 12 meses). Debe revacunarse antes del registro.'
  if (fotos.length === 0) errores.fotos = 'Adjunte al menos una fotografía del animal.'
  const ver = (campo) => intentado && errores[campo]

  const guardar = async () => {
    setIntentado(true)
    setError('')
    if (Object.keys(errores).length) return
    setEnviando(true)
    try {
      await onGuardar({
        mascotaId: Number(mascotaId),
        microchip: microchip.replace(/\s/g, ''),
        raza: raza.trim(),
        fechaVacuna,
        observaciones: observaciones.trim(),
        fotos: fotos.map(({ dataUrl }) => ({ dataUrl })),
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
      title="Registrar Perro Potencialmente Peligroso"
      subtitle="Empadronamiento con microchip (Ordenanza municipal)"
      icon={ShieldAlert}
      footer={<BotonesModal onCancelar={onClose} onConfirmar={guardar} enviando={enviando} icono={Save} texto="Registrar PPP" />}
    >
      <div className="space-y-5">
        <form onSubmit={buscar} noValidate>
          <Campo id="p-dni" label="DNI del Tutor" requerido error={ver('tutor')}>
            <div className="flex gap-2">
              <input id="p-dni" inputMode="numeric" maxLength={10} value={dni} onChange={(e) => setDni(e.target.value)} placeholder="Ej: 22341569" className={inputCls} autoFocus />
              <button type="submit" disabled={buscando || !dni.trim()} className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#1859A8] px-4 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50">
                {buscando ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
                <span className="hidden sm:inline">Buscar</span>
              </button>
            </div>
          </Campo>
        </form>

        {errorBusqueda && <Alerta>{errorBusqueda}</Alerta>}
        {tutor && (
          <div className="flex items-center gap-2 rounded-xl bg-[#F8FAFC] px-4 py-3 text-sm ring-1 ring-slate-100">
            <CheckCircle2 size={16} className="shrink-0 text-[#6EAE21]" />
            <span className="font-semibold text-[#1859A8]">{tutor.nombre}</span>
            <span className="text-[#595959]/80">· {tutor.domicilio}</span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id="p-mascota" label="Canino" requerido error={ver('mascota')}>
            <select id="p-mascota" value={mascotaId} disabled={!tutor} onChange={(e) => elegirMascota(e.target.value)} className={`${inputCls} ${conError(ver('mascota'))}`}>
              <option value="">{tutor ? 'Seleccionar…' : 'Primero busque al tutor'}</option>
              {tutor?.mascotas.map((m) => {
                const motivo = impedimento(m)
                return (
                  <option key={m.id} value={m.id} disabled={Boolean(motivo)}>
                    {m.nombre} — {m.especie}, {m.sexo}
                    {motivo ? ` (${motivo})` : ''}
                  </option>
                )
              })}
            </select>
          </Campo>
          <Campo id="p-raza" label="Raza" requerido error={ver('raza')}>
            <input id="p-raza" maxLength={50} value={raza} onChange={(e) => setRaza(e.target.value)} placeholder="Ej: Rottweiler, Pitbull, Dogo…" className={`${inputCls} ${conError(ver('raza'))}`} />
          </Campo>
          <Campo id="p-chip" label="N° de Microchip (RFID)" requerido error={ver('microchip')} ayuda="15 dígitos. Código único de identificación del animal.">
            <input id="p-chip" inputMode="numeric" maxLength={18} value={microchip} onChange={(e) => setMicrochip(e.target.value)} placeholder="032001000000000" className={`${inputCls} font-mono ${conError(ver('microchip'))}`} />
          </Campo>
          <Campo id="p-vacuna" label="Última vacuna antirrábica" requerido error={ver('fechaVacuna')} ayuda="Debe estar al día (últimos 12 meses).">
            <input id="p-vacuna" type="date" max={hoyISO()} value={fechaVacuna} onChange={(e) => setFechaVacuna(e.target.value)} className={`${inputCls} ${conError(ver('fechaVacuna'))}`} />
          </Campo>
        </div>

        <div>
          <p className="mb-1.5 text-sm font-medium text-[#595959]">
            Fotografías identificatorias <span className="text-[#EB2227]">*</span>
          </p>
          <div className="flex flex-wrap gap-3">
            {fotos.map((f, i) => (
              <div key={i} className="relative h-24 w-24 overflow-hidden rounded-xl ring-1 ring-slate-200">
                <img src={f.dataUrl} alt={f.nombre} className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => setFotos((prev) => prev.filter((_, j) => j !== i))}
                  className="absolute right-1 top-1 rounded-full bg-black/60 p-0.5 text-white hover:bg-black/80"
                  aria-label={`Quitar ${f.nombre}`}
                >
                  <X size={14} />
                </button>
              </div>
            ))}
            {fotos.length < MAX_FOTOS && (
              <label
                className={`grid h-24 w-24 cursor-pointer place-items-center rounded-xl border-2 border-dashed text-xs text-[#595959]/80 hover:border-[#00AEEF] hover:text-[#00AEEF] ${
                  ver('fotos') ? 'border-[#EB2227]' : 'border-slate-200'
                }`}
              >
                <span className="flex flex-col items-center gap-1">
                  <ImagePlus size={22} /> Agregar
                </span>
                <input type="file" accept={TIPOS.join(',')} multiple onChange={agregarFotos} className="sr-only" />
              </label>
            )}
          </div>
          <p className={`mt-1 text-xs ${errorFotos || ver('fotos') ? 'text-[#EB2227]' : 'text-[#595959]/70'}`}>
            {errorFotos || ver('fotos') || `JPG, PNG o WEBP · hasta ${MAX_FOTOS} fotos de 2 MB.`}
          </p>
        </div>

        <Campo id="p-obs" label="Observaciones">
          <textarea id="p-obs" rows={2} maxLength={300} value={observaciones} onChange={(e) => setObservaciones(e.target.value)} className={`${inputCls} resize-none`} />
        </Campo>

        {error && <Alerta>{error}</Alerta>}
      </div>
    </Modal>
  )
}
