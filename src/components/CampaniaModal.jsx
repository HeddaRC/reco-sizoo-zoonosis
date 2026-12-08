import { useState } from 'react'
import { MapPinOff, Save, Syringe } from 'lucide-react'
import Modal from './Modal'
import MapaUbicacionInput from './MapaUbicacionInput'
import { ESTADOS_CAMPANIA, TRANSICIONES_CAMPANIA, hoyISO } from '../data/constantes'
import { Alerta, BotonesModal, Campo } from './form'
import { conError, inputCls } from '../data/formulario'

function validar(d) {
  const errores = {}
  const n = d.nombre.trim()
  if (n.length < 3 || n.length > 100) errores.nombre = 'Entre 3 y 100 caracteres.'
  const l = d.lugar.trim()
  if (l.length < 3 || l.length > 100) errores.lugar = 'Ingrese el lugar de la campaña.'
  if (!d.fechaInicio) errores.fechaInicio = 'Ingrese la fecha de inicio.'
  if (!d.fechaFin) errores.fechaFin = 'Ingrese la fecha de fin.'
  else if (d.fechaInicio && d.fechaFin < d.fechaInicio) errores.fechaFin = 'No puede ser anterior a la fecha de inicio.'
  const meta = Number(d.metaDosis)
  if (!Number.isInteger(meta) || meta <= 0) errores.metaDosis = 'Ingrese un entero mayor a 0.'
  const lote = d.loteDosis.trim()
  if (lote.length < 2 || lote.length > 40) errores.loteDosis = 'Ingrese el lote de dosis de la campaña.'
  if (d.personal.length === 0) errores.personal = 'Asigne al menos un integrante.'
  return errores
}

// CU03.1 Configurar Nueva Campaña. Con `campania` funciona como edición, incluyendo el cambio de
// estado (Planificada → En curso → Finalizada, con salida a Cancelada en cualquier punto previo).
export default function CampaniaModal({ campania, catalogos, onClose, onGuardar }) {
  const esNueva = !campania
  const [datos, setDatos] = useState({
    nombre: campania?.nombre ?? '',
    especie: campania?.especie ?? 'Ambas',
    lugar: campania?.lugar ?? '',
    fechaInicio: campania?.fechaInicio ?? hoyISO(),
    fechaFin: campania?.fechaFin ?? hoyISO(),
    metaDosis: campania?.metaDosis ?? '',
    loteDosis: campania?.loteDosis ?? '',
    personal: campania?.personal?.map((p) => p.id) ?? [],
    estado: campania?.estado ?? ESTADOS_CAMPANIA.PLANIFICADA,
    observaciones: campania?.observaciones ?? '',
    ubicacion: campania?.ubicacion ?? null,
  })
  const [intentado, setIntentado] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  const errores = validar(datos)
  const ver = (campo) => intentado && errores[campo]
  const cambiar = (campo) => (e) => setDatos((d) => ({ ...d, [campo]: e.target.value }))
  const alternarPersonal = (id) =>
    setDatos((d) => ({ ...d, personal: d.personal.includes(id) ? d.personal.filter((p) => p !== id) : [...d.personal, id] }))

  const estadosPosibles = esNueva ? [ESTADOS_CAMPANIA.PLANIFICADA] : [campania.estado, ...TRANSICIONES_CAMPANIA[campania.estado]]

  const guardar = async () => {
    setIntentado(true)
    setError('')
    if (Object.keys(errores).length) return
    setEnviando(true)
    try {
      await onGuardar({
        ...datos,
        nombre: datos.nombre.trim(),
        lugar: datos.lugar.trim(),
        metaDosis: Number(datos.metaDosis),
        loteDosis: datos.loteDosis.trim(),
        observaciones: datos.observaciones.trim(),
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
      size="max-w-xl"
      title={esNueva ? 'Nueva Campaña de Vacunación' : 'Editar Campaña'}
      subtitle={esNueva ? 'Configuración inicial (RF: Gestión de Campañas)' : campania.nombre}
      icon={Syringe}
      footer={<BotonesModal onCancelar={onClose} onConfirmar={guardar} enviando={enviando} icono={Save} texto={esNueva ? 'Crear campaña' : 'Guardar cambios'} />}
    >
      <div className="space-y-4">
        <Campo id="cp-nombre" label="Nombre de la campaña" requerido error={ver('nombre')}>
          <input id="cp-nombre" maxLength={100} value={datos.nombre} onChange={cambiar('nombre')} placeholder="Antirrábica 2026 · Barrio Centro" className={`${inputCls} ${conError(ver('nombre'))}`} autoFocus />
        </Campo>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id="cp-especie" label="Especie objetivo" requerido>
            <select id="cp-especie" value={datos.especie} onChange={cambiar('especie')} className={inputCls}>
              <option>Ambas</option>
              <option>Canino</option>
              <option>Felino</option>
            </select>
          </Campo>
          <Campo id="cp-meta" label="Meta de dosis" requerido error={ver('metaDosis')}>
            <input id="cp-meta" type="number" min="1" step="1" value={datos.metaDosis} onChange={cambiar('metaDosis')} className={`${inputCls} ${conError(ver('metaDosis'))}`} />
          </Campo>
        </div>
        <Campo id="cp-lugar" label="Lugar" requerido error={ver('lugar')} ayuda="Plaza, club o posta donde se aplican las dosis.">
          <input id="cp-lugar" maxLength={100} value={datos.lugar} onChange={cambiar('lugar')} placeholder="Plaza San Martín" className={`${inputCls} ${conError(ver('lugar'))}`} />
        </Campo>
        <Campo
          id="cp-ubicacion"
          label="Ubicación en el mapa (opcional)"
          ayuda="Hacé clic en el mapa para marcar la zona. Así la campaña también aparece en el Mapa de Calor Territorial (RF16)."
        >
          <div className="space-y-2">
            <MapaUbicacionInput valor={datos.ubicacion} onCambiar={(ubicacion) => setDatos((d) => ({ ...d, ubicacion }))} />
            <div className="flex items-center justify-between text-xs text-[#595959]/80">
              <span>{datos.ubicacion ? `Lat ${datos.ubicacion.lat.toFixed(5)}, Lng ${datos.ubicacion.lng.toFixed(5)}` : 'Sin ubicación marcada.'}</span>
              {datos.ubicacion && (
                <button
                  type="button"
                  onClick={() => setDatos((d) => ({ ...d, ubicacion: null }))}
                  className="flex items-center gap-1 font-semibold text-[#EB2227] hover:underline"
                >
                  <MapPinOff size={13} /> Quitar ubicación
                </button>
              )}
            </div>
          </div>
        </Campo>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id="cp-inicio" label="Fecha de inicio" requerido error={ver('fechaInicio')}>
            <input id="cp-inicio" type="date" value={datos.fechaInicio} onChange={cambiar('fechaInicio')} className={`${inputCls} ${conError(ver('fechaInicio'))}`} />
          </Campo>
          <Campo id="cp-fin" label="Fecha de fin" requerido error={ver('fechaFin')}>
            <input id="cp-fin" type="date" value={datos.fechaFin} onChange={cambiar('fechaFin')} className={`${inputCls} ${conError(ver('fechaFin'))}`} />
          </Campo>
        </div>
        <Campo id="cp-lote" label="Lote de dosis" requerido error={ver('loteDosis')} ayuda="Lote del cargamento de vacunas recibido para esta campaña.">
          <input id="cp-lote" maxLength={40} value={datos.loteDosis} onChange={cambiar('loteDosis')} placeholder="LOT-2026-04" className={`${inputCls} ${conError(ver('loteDosis'))}`} />
        </Campo>
        <Campo id="cp-personal" label="Personal a cargo" requerido error={ver('personal')} ayuda="Veterinarios/as y administrativos/as asignados a esta campaña en terreno.">
          <div id="cp-personal" className={`space-y-1.5 rounded-xl border p-3 ${conError(ver('personal')) || 'border-slate-200'}`}>
            {catalogos.personalCampania.length === 0 && <p className="text-sm text-[#595959]/70">No hay personal disponible para asignar.</p>}
            {catalogos.personalCampania.map((p) => (
              <label key={p.id} className="flex items-center gap-2 text-sm text-[#595959]">
                <input type="checkbox" checked={datos.personal.includes(p.id)} onChange={() => alternarPersonal(p.id)} className="h-4 w-4 accent-[#00AEEF]" />
                {p.nombre} <span className="text-xs text-[#595959]/60">({p.rol})</span>
              </label>
            ))}
          </div>
        </Campo>
        {!esNueva && (
          <Campo id="cp-estado" label="Estado" requerido ayuda="Una vez Finalizada o Cancelada, la campaña no se puede reabrir.">
            <select id="cp-estado" value={datos.estado} onChange={cambiar('estado')} className={inputCls}>
              {estadosPosibles.map((e) => (
                <option key={e}>{e}</option>
              ))}
            </select>
          </Campo>
        )}
        <Campo id="cp-obs" label="Observaciones">
          <textarea id="cp-obs" rows={2} maxLength={300} value={datos.observaciones} onChange={cambiar('observaciones')} className={`${inputCls} resize-none`} />
        </Campo>
        {error && <Alerta>{error}</Alerta>}
      </div>
    </Modal>
  )
}
