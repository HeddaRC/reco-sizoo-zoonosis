import { useState } from 'react'
import { AlertCircle, CheckCircle2, Loader2, LogIn, MapPin, Megaphone, Send } from 'lucide-react'
import { api } from '../api'
import { dentroDeColoniaCaroya } from '../data/constantes'
import Franja from './Franja'

const inputCls =
  'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-[#595959] outline-none transition focus:border-[#00AEEF] focus:ring-2 focus:ring-[#00AEEF]/20'
const conError = (error) => (error ? 'border-[#EB2227] focus:border-[#EB2227] focus:ring-[#EB2227]/20' : '')

const MOTIVOS = ['Maltrato animal', 'Perros sueltos en la vía pública', 'Otro']

const VACIO = { motivo: '', descripcion: '', direccion: '', animalDescripcion: '', dni: '', nombre: '', telefono: '', sitioWeb: '' }

function validar(d, ubicacionOk) {
  const errores = {}
  if (!d.motivo) errores.motivo = 'Seleccione el motivo.'
  const desc = d.descripcion.trim()
  if (desc.length < 10 || desc.length > 500) errores.descripcion = 'Entre 10 y 500 caracteres.'
  const dir = d.direccion.trim()
  if (dir.length < 3 || dir.length > 150) errores.direccion = 'Ingrese la dirección o referencia del lugar.'
  if (!ubicacionOk) errores.ubicacion = 'Compartí tu ubicación para poder continuar.'
  const dni = d.dni.replace(/\D/g, '')
  if (dni && !/^\d{7,8}$/.test(dni)) errores.dni = 'El DNI debe tener 7 u 8 dígitos.'
  return errores
}

// CU04.1 (Portal Web): formulario público, sin inicio de sesión, para que cualquier vecino cargue
// un reclamo. Exige compartir la ubicación del dispositivo y valida que esté dentro de Colonia
// Caroya antes de permitir el envío.
export default function ReclamoPublico() {
  const [datos, setDatos] = useState(VACIO)
  const [ubicacion, setUbicacion] = useState(null)
  const [estadoUbicacion, setEstadoUbicacion] = useState('inicial') // inicial | buscando | ok | fuera | error
  const [intentado, setIntentado] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const [caso, setCaso] = useState(null)

  const errores = validar(datos, estadoUbicacion === 'ok')
  const ver = (campo) => intentado && errores[campo]
  const cambiar = (campo) => (e) => setDatos((d) => ({ ...d, [campo]: e.target.value }))

  const pedirUbicacion = () => {
    setEstadoUbicacion('buscando')
    if (!navigator.geolocation) return setEstadoUbicacion('error')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (dentroDeColoniaCaroya(coords.latitude, coords.longitude)) {
          setUbicacion({ lat: coords.latitude, lng: coords.longitude })
          setEstadoUbicacion('ok')
        } else {
          setUbicacion(null)
          setEstadoUbicacion('fuera')
        }
      },
      () => {
        setUbicacion(null)
        setEstadoUbicacion('error')
      },
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  const enviar = async () => {
    setIntentado(true)
    setError('')
    if (Object.keys(errores).length) return
    setEnviando(true)
    try {
      const r = await api.crearReclamoPublico({
        motivo: datos.motivo,
        descripcion: datos.descripcion.trim(),
        direccion: datos.direccion.trim(),
        animalDescripcion: datos.animalDescripcion.trim(),
        denunciante: { dni: datos.dni.replace(/\D/g, ''), nombre: datos.nombre.trim(), telefono: datos.telefono.trim() },
        latitud: ubicacion.lat,
        longitud: ubicacion.lng,
        sitioWeb: datos.sitioWeb,
      })
      setCaso(r.id)
    } catch (e) {
      setError(e.message)
    } finally {
      setEnviando(false)
    }
  }

  const nuevoReclamo = () => {
    setDatos(VACIO)
    setUbicacion(null)
    setEstadoUbicacion('inicial')
    setIntentado(false)
    setError('')
    setCaso(null)
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#1859A8] to-[#0b3a73] p-4">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex flex-col items-center gap-3 bg-[#1859A8] px-6 py-7 text-white">
          <img src="/logo-muni.png" alt="Municipalidad de Colonia Caroya" className="h-14 w-auto object-contain" />
          <div className="text-center">
            <p className="text-xl font-bold">ReCo Sizoo</p>
            <p className="text-sm text-white/75">Área de Zoonosis · Reclamos y Denuncias</p>
          </div>
        </div>
        <Franja />

        {caso !== null ? (
          <div className="space-y-4 px-6 py-8 text-center">
            <CheckCircle2 size={40} className="mx-auto text-[#6EAE21]" />
            <div>
              <p className="text-lg font-bold text-[#1859A8]">¡Gracias por tu reclamo!</p>
              <p className="mt-1 text-sm text-[#595959]">
                Quedó registrado con el <span className="font-semibold">N° de Caso {caso}</span>. El Cuerpo de Inspectores lo va a revisar a la brevedad.
              </p>
            </div>
            <button onClick={nuevoReclamo} className="min-h-[48px] inline-flex items-center gap-2 rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-[#595959] hover:bg-[#F8FAFC]">
              Cargar otro reclamo
            </button>
          </div>
        ) : (
          <div className="space-y-4 px-6 py-6">
            <p className="text-sm text-[#595959]">
              Contanos qué pasó. Si es una urgencia veterinaria o un ataque en curso, llamá directamente a la Municipalidad.
            </p>

            <div>
              <label htmlFor="rp-motivo" className="mb-1.5 block text-sm font-medium text-[#595959]">
                Motivo <span className="text-[#EB2227]">*</span>
              </label>
              <select id="rp-motivo" value={datos.motivo} onChange={cambiar('motivo')} className={`${inputCls} ${conError(ver('motivo'))}`}>
                <option value="">Seleccionar…</option>
                {MOTIVOS.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
              {ver('motivo') && <p className="mt-1 text-xs text-[#EB2227]">{ver('motivo')}</p>}
            </div>

            <div>
              <label htmlFor="rp-desc" className="mb-1.5 block text-sm font-medium text-[#595959]">
                Descripción <span className="text-[#EB2227]">*</span>
              </label>
              <textarea id="rp-desc" rows={3} maxLength={500} value={datos.descripcion} onChange={cambiar('descripcion')} className={`${inputCls} resize-none ${conError(ver('descripcion'))}`} />
              {ver('descripcion') && <p className="mt-1 text-xs text-[#EB2227]">{ver('descripcion')}</p>}
            </div>

            <div>
              <label htmlFor="rp-dir" className="mb-1.5 block text-sm font-medium text-[#595959]">
                Dirección o referencia <span className="text-[#EB2227]">*</span>
              </label>
              <input id="rp-dir" maxLength={150} value={datos.direccion} onChange={cambiar('direccion')} placeholder="Calle 48 N° 215, entre…" className={`${inputCls} ${conError(ver('direccion'))}`} />
              {ver('direccion') && <p className="mt-1 text-xs text-[#EB2227]">{ver('direccion')}</p>}
            </div>

            <div>
              <label htmlFor="rp-animal" className="mb-1.5 block text-sm font-medium text-[#595959]">
                Descripción del animal (opcional)
              </label>
              <textarea id="rp-animal" rows={2} maxLength={300} value={datos.animalDescripcion} onChange={cambiar('animalDescripcion')} className={`${inputCls} resize-none`} />
            </div>

            <div className="rounded-xl bg-[#F8FAFC] p-4 ring-1 ring-slate-100">
              <p className="mb-2 text-sm font-medium text-[#595959]">
                Ubicación <span className="text-[#EB2227]">*</span>
              </p>
              <button
                type="button"
                onClick={pedirUbicacion}
                disabled={estadoUbicacion === 'buscando'}
                className="min-h-[48px] inline-flex items-center gap-2 rounded-xl bg-[#1859A8] px-4 py-2.5 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-60"
              >
                {estadoUbicacion === 'buscando' ? <Loader2 size={16} className="animate-spin" /> : <MapPin size={16} />}
                {ubicacion ? 'Actualizar ubicación' : 'Usar mi ubicación actual'}
              </button>
              {estadoUbicacion === 'ok' && (
                <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-[#4D7A17]">
                  <CheckCircle2 size={14} /> Ubicación capturada dentro de Colonia Caroya.
                </p>
              )}
              {estadoUbicacion === 'fuera' && (
                <p className="mt-2 text-xs font-semibold text-[#EB2227]">
                  Esa ubicación no está dentro de Colonia Caroya. Si el hecho ocurrió en la localidad, volvé a intentarlo desde ahí.
                </p>
              )}
              {estadoUbicacion === 'error' && (
                <p className="mt-2 text-xs font-semibold text-[#EB2227]">No pudimos acceder a tu ubicación. Revisá los permisos del navegador e intentá de nuevo.</p>
              )}
              {ver('ubicacion') && estadoUbicacion !== 'fuera' && estadoUbicacion !== 'error' && <p className="mt-2 text-xs font-semibold text-[#EB2227]">{ver('ubicacion')}</p>}
              <p className="mt-2 text-xs text-[#595959]/70">Solo se usa para confirmar que el reclamo corresponde al partido de Colonia Caroya.</p>
            </div>

            <div className="rounded-xl bg-[#F8FAFC] p-4 ring-1 ring-slate-100">
              <p className="mb-3 text-sm font-medium text-[#595959]">Tus datos (opcional)</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="rp-dni" className="mb-1.5 block text-sm font-medium text-[#595959]">
                    DNI
                  </label>
                  <input id="rp-dni" inputMode="numeric" maxLength={10} value={datos.dni} onChange={cambiar('dni')} className={`${inputCls} ${conError(ver('dni'))}`} />
                  {ver('dni') && <p className="mt-1 text-xs text-[#EB2227]">{ver('dni')}</p>}
                </div>
                <div>
                  <label htmlFor="rp-tel" className="mb-1.5 block text-sm font-medium text-[#595959]">
                    Teléfono
                  </label>
                  <input id="rp-tel" maxLength={20} value={datos.telefono} onChange={cambiar('telefono')} className={inputCls} />
                </div>
              </div>
              <div className="mt-4">
                <label htmlFor="rp-nombre" className="mb-1.5 block text-sm font-medium text-[#595959]">
                  Nombre
                </label>
                <input id="rp-nombre" maxLength={80} value={datos.nombre} onChange={cambiar('nombre')} className={inputCls} />
              </div>
              <p className="mt-2 text-xs text-[#595959]/70">Podés dejarlo en blanco si preferís reportar de forma anónima.</p>
            </div>

            {/* Honeypot: invisible para personas, suele quedar completo cuando lo llena un bot */}
            <div className="sr-only" aria-hidden="true">
              <label htmlFor="rp-sitio">Sitio web</label>
              <input id="rp-sitio" name="sitioWeb" tabIndex={-1} autoComplete="off" value={datos.sitioWeb} onChange={cambiar('sitioWeb')} />
            </div>

            {error && (
              <div role="alert" className="flex items-start gap-2 rounded-xl border border-[#EB2227]/30 bg-[#EB2227]/5 p-3 text-sm text-[#EB2227]">
                <AlertCircle size={18} className="mt-0.5 shrink-0" />
                {error}
              </div>
            )}

            <button
              onClick={enviar}
              disabled={enviando}
              className="min-h-[48px] flex w-full items-center justify-center gap-2 rounded-xl bg-[#00AEEF] py-3 text-sm font-semibold text-white shadow-md shadow-[#00AEEF]/30 transition hover:brightness-105 disabled:opacity-60"
            >
              {enviando ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
              Enviar reclamo
            </button>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-[#F8FAFC] px-6 py-3">
          <p className="flex items-center gap-1.5 text-xs text-[#595959]/70">
            <Megaphone size={13} /> Municipalidad de Colonia Caroya
          </p>
          <a href="/" className="inline-flex items-center gap-1 text-xs font-semibold text-[#1859A8] hover:underline">
            <LogIn size={13} /> Soy personal municipal
          </a>
        </div>
      </div>
    </div>
  )
}
