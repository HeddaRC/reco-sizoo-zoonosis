import { useState } from 'react'
import { AlertCircle, CheckCircle2, Loader2, PawPrint, PencilLine, Save, Search, UserPlus } from 'lucide-react'
import Modal from './Modal'
import { api } from '../api'
import { hoyISO } from '../data/constantes'
import { Alerta, BotonesModal, Campo } from './form'
import { RE_NOMBRE, conError, inputCls } from '../data/formulario'

function validar(d) {
  const errores = {}
  const n = d.nombre.trim()
  if (n.length < 2 || n.length > 40 || !RE_NOMBRE.test(n)) errores.nombre = 'Solo letras, entre 2 y 40 caracteres.'
  if (!d.especie) errores.especie = 'Seleccione la especie.'
  if (!d.sexo) errores.sexo = 'Seleccione el sexo.'
  if (!d.fechaNacimiento) errores.fechaNacimiento = 'Ingrese la fecha de nacimiento.'
  else if (d.fechaNacimiento > hoyISO()) errores.fechaNacimiento = 'No puede ser una fecha futura.'
  const kg = Number(d.peso)
  if (d.peso === '' || !(kg > 0) || kg > 100) errores.peso = 'Entre 0,1 y 100 kg.'
  const chip = d.microchip.replace(/\s/g, '')
  if (chip && !/^\d{15}$/.test(chip)) errores.microchip = 'Debe tener exactamente 15 dígitos.'
  return errores
}

// CU01.2 Registrar Mascota (RF02: vinculada directamente a su tutor). Con `mascota` funciona como
// edición (ej. cargar el microchip más adelante si no se tuvo al momento del alta). Si no se recibe
// `tutor`, el propio modal lo busca primero por DNI (igual que el modal de Nuevo Turno).
export default function MascotaModal({ tutor: tutorInicial, mascota, onClose, onGuardar, onRegistrarCiudadano }) {
  const esNuevo = !mascota
  const [tutor, setTutor] = useState(tutorInicial ?? null)
  const [dni, setDni] = useState('')
  const [buscando, setBuscando] = useState(false)
  const [errorBusqueda, setErrorBusqueda] = useState('')
  const [datos, setDatos] = useState({
    nombre: mascota?.nombre ?? '',
    especie: mascota?.especie ?? '',
    sexo: mascota?.sexo === 'Macho' ? 'M' : mascota?.sexo === 'Hembra' ? 'H' : '',
    fechaNacimiento: mascota?.fechaNacimiento ?? '',
    peso: mascota?.peso ?? '',
    microchip: mascota?.microchip ?? '',
    castrado: mascota?.castrado ?? false,
  })
  const [intentado, setIntentado] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  const errores = validar(datos)
  const ver = (campo) => intentado && errores[campo]
  const cambiar = (campo) => (e) => setDatos((d) => ({ ...d, [campo]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))

  const buscarTutor = async (e) => {
    e?.preventDefault()
    const limpio = dni.replace(/\D/g, '')
    if (!/^\d{7,8}$/.test(limpio)) return setErrorBusqueda('El DNI debe tener 7 u 8 dígitos, sin puntos.')
    setErrorBusqueda('')
    setBuscando(true)
    try {
      setTutor(await api.buscarCiudadano(limpio))
    } catch (err) {
      setErrorBusqueda(err.message) // tutor no registrado en el padrón
    } finally {
      setBuscando(false)
    }
  }

  const noRegistrado = errorBusqueda.startsWith('No se encontró')

  const guardar = async () => {
    setIntentado(true)
    setError('')
    if (Object.keys(errores).length) return
    setEnviando(true)
    try {
      await onGuardar({ ...datos, dni: tutor.dni, peso: Number(datos.peso), microchip: datos.microchip.replace(/\s/g, '') })
    } catch (e) {
      setError(e.message)
      setEnviando(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="max-w-xl"
      title={esNuevo ? 'Registrar Mascota' : 'Editar Mascota'}
      subtitle={tutor ? `Tutor: ${tutor.nombre} (DNI ${tutor.dni})` : 'Busque primero al tutor'}
      icon={esNuevo ? PawPrint : PencilLine}
      footer={
        tutor && (
          <BotonesModal
            onCancelar={onClose}
            onConfirmar={guardar}
            enviando={enviando}
            icono={Save}
            texto={esNuevo ? 'Guardar mascota' : 'Guardar cambios'}
          />
        )
      }
    >
      {!tutor ? (
        <div className="space-y-4">
          <form onSubmit={buscarTutor} noValidate>
            <label htmlFor="mt-dni" className="mb-1.5 block text-sm font-medium text-[#595959]">
              DNI del Tutor
            </label>
            <div className="flex gap-2">
              <input
                id="mt-dni"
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
          {errorBusqueda && (
            <div role="alert" className="flex items-start gap-3 rounded-xl border border-[#EB2227]/30 bg-[#EB2227]/5 p-3 text-sm text-[#EB2227]">
              <AlertCircle size={18} className="mt-0.5 shrink-0" />
              <div>
                <p>{errorBusqueda}</p>
                {noRegistrado && onRegistrarCiudadano && (
                  <button
                    onClick={() => onRegistrarCiudadano(dni.replace(/\D/g, ''))}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#1859A8] ring-1 ring-[#1859A8]/30 hover:bg-[#1859A8]/5"
                  >
                    <UserPlus size={14} /> Registrar ciudadano con DNI {dni.replace(/\D/g, '')}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {!tutorInicial && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-[#F8FAFC] px-4 py-3 text-sm ring-1 ring-slate-100">
              <CheckCircle2 size={16} className="shrink-0 text-[#6EAE21]" />
              <span className="font-semibold text-[#1859A8]">{tutor.nombre}</span>
              <span className="text-[#595959]/80">
                · Tel. {tutor.telefono} · {tutor.domicilio}
              </span>
            </div>
          )}
          <Campo id="m-nombre" label="Nombre" requerido error={ver('nombre')}>
            <input id="m-nombre" maxLength={40} value={datos.nombre} onChange={cambiar('nombre')} className={`${inputCls} ${conError(ver('nombre'))}`} autoFocus />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id="m-especie" label="Especie" requerido error={ver('especie')}>
              <select id="m-especie" value={datos.especie} onChange={cambiar('especie')} className={`${inputCls} ${conError(ver('especie'))}`}>
                <option value="">Seleccionar…</option>
                <option>Canino</option>
                <option>Felino</option>
              </select>
            </Campo>
            <Campo id="m-sexo" label="Sexo" requerido error={ver('sexo')}>
              <select id="m-sexo" value={datos.sexo} onChange={cambiar('sexo')} className={`${inputCls} ${conError(ver('sexo'))}`}>
                <option value="">Seleccionar…</option>
                <option value="M">Macho</option>
                <option value="H">Hembra</option>
              </select>
            </Campo>
            <Campo id="m-nac" label="Fecha de nacimiento" requerido error={ver('fechaNacimiento')} ayuda="Si no se conoce, una fecha aproximada.">
              <input id="m-nac" type="date" max={hoyISO()} value={datos.fechaNacimiento} onChange={cambiar('fechaNacimiento')} className={`${inputCls} ${conError(ver('fechaNacimiento'))}`} />
            </Campo>
            <Campo id="m-peso" label="Peso (kg)" requerido error={ver('peso')}>
              <input id="m-peso" type="number" step="0.1" min="0" value={datos.peso} onChange={cambiar('peso')} placeholder="0.0" className={`${inputCls} ${conError(ver('peso'))}`} />
            </Campo>
          </div>
          <Campo id="m-chip" label="Microchip" error={ver('microchip')} ayuda="Opcional. 15 dígitos; no puede repetirse en el padrón.">
            <input id="m-chip" inputMode="numeric" maxLength={18} value={datos.microchip} onChange={cambiar('microchip')} placeholder="032001000000000" className={`${inputCls} font-mono ${conError(ver('microchip'))}`} />
          </Campo>
          <label className="flex items-center gap-2 text-sm text-[#595959]">
            <input type="checkbox" checked={datos.castrado} onChange={cambiar('castrado')} className="h-4 w-4 accent-[#00AEEF]" />
            Ya se encuentra castrado/a
          </label>
          {error && <Alerta>{error}</Alerta>}
        </div>
      )}
    </Modal>
  )
}
