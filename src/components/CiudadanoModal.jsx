import { useState } from 'react'
import { Save, UserPlus, UserRoundPen } from 'lucide-react'
import Modal from './Modal'
import { Alerta, BotonesModal, Campo } from './form'
import { RE_NOMBRE, conError, inputCls } from '../data/formulario'

function validar({ dni, nombre, telefono, domicilio }, esNuevo) {
  const errores = {}
  if (esNuevo && !/^\d{7,8}$/.test(dni.replace(/\D/g, ''))) errores.dni = 'El DNI debe tener 7 u 8 dígitos.'
  const n = nombre.trim()
  if (n.length < 3 || n.length > 80 || !RE_NOMBRE.test(n)) errores.nombre = 'Solo letras, entre 3 y 80 caracteres.'
  if (!/^[\d\s()+-]{6,20}$/.test(telefono.trim()) || (telefono.match(/\d/g) ?? []).length < 6)
    errores.telefono = 'Ingrese un teléfono válido (al menos 6 dígitos).'
  if (domicilio.trim().length < 3) errores.domicilio = 'Ingrese el domicilio.'
  return errores
}

// CU01.1 Registrar Ciudadano (Tutor). Con `ciudadano` funciona como edición (RF01: registrar y actualizar).
export default function CiudadanoModal({ ciudadano, dniInicial = '', onClose, onGuardar }) {
  const esNuevo = !ciudadano
  const [datos, setDatos] = useState({
    dni: ciudadano?.dni ?? dniInicial,
    nombre: ciudadano?.nombre ?? '',
    telefono: ciudadano?.telefono ?? '',
    domicilio: ciudadano?.domicilio ?? '',
  })
  const [intentado, setIntentado] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  const errores = validar(datos, esNuevo)
  const ver = (campo) => intentado && errores[campo]
  const cambiar = (campo) => (e) => setDatos((d) => ({ ...d, [campo]: e.target.value }))

  const guardar = async () => {
    setIntentado(true)
    setError('')
    if (Object.keys(errores).length) return
    setEnviando(true)
    try {
      await onGuardar({ ...datos, dni: datos.dni.replace(/\D/g, '') })
    } catch (e) {
      setError(e.message)
      setEnviando(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="max-w-lg"
      title={esNuevo ? 'Registrar Ciudadano (Tutor)' : 'Actualizar datos del Ciudadano'}
      subtitle={esNuevo ? 'Alta en el padrón municipal' : `DNI ${ciudadano.dni}`}
      icon={esNuevo ? UserPlus : UserRoundPen}
      footer={<BotonesModal onCancelar={onClose} onConfirmar={guardar} enviando={enviando} icono={Save} texto="Guardar" />}
    >
      <div className="space-y-4">
        <Campo id="c-dni" label="DNI" requerido error={ver('dni')} ayuda={esNuevo ? 'Sin puntos. Es el identificador único del ciudadano.' : 'El DNI no se puede modificar.'}>
          <input
            id="c-dni"
            inputMode="numeric"
            maxLength={10}
            value={datos.dni}
            disabled={!esNuevo}
            onChange={cambiar('dni')}
            className={`${inputCls} ${conError(ver('dni'))}`}
            autoFocus={esNuevo}
          />
        </Campo>
        <Campo id="c-nombre" label="Nombre y apellido" requerido error={ver('nombre')}>
          <input id="c-nombre" maxLength={80} value={datos.nombre} onChange={cambiar('nombre')} className={`${inputCls} ${conError(ver('nombre'))}`} autoFocus={!esNuevo} />
        </Campo>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id="c-tel" label="Teléfono" requerido error={ver('telefono')}>
            <input id="c-tel" inputMode="tel" maxLength={20} value={datos.telefono} onChange={cambiar('telefono')} placeholder="3525 41-2233" className={`${inputCls} ${conError(ver('telefono'))}`} />
          </Campo>
          <Campo id="c-dom" label="Domicilio" requerido error={ver('domicilio')}>
            <input id="c-dom" maxLength={100} value={datos.domicilio} onChange={cambiar('domicilio')} placeholder="Av. San Martín 3120" className={`${inputCls} ${conError(ver('domicilio'))}`} />
          </Campo>
        </div>
        {error && <Alerta>{error}</Alerta>}
      </div>
    </Modal>
  )
}
