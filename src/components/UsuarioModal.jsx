import { useState } from 'react'
import { Save, ShieldAlert, UserCog, UserPlus } from 'lucide-react'
import Modal from './Modal'
import { ROLES } from '../data/constantes'
import { Alerta, BotonesModal, Campo } from './form'
import { RE_NOMBRE, conError, inputCls } from '../data/formulario'

function validar(d, esNuevo) {
  const errores = {}
  if (esNuevo && !/^[a-z0-9.]{3,20}$/.test(d.usuario.trim().toLowerCase())) errores.usuario = 'Entre 3 y 20 caracteres: minúsculas, números o puntos.'
  const n = d.nombre.trim()
  if (n.length < 3 || n.length > 80 || !RE_NOMBRE.test(n)) errores.nombre = 'Solo letras, entre 3 y 80 caracteres.'
  if (!d.rol) errores.rol = 'Seleccione un rol.'
  if (d.rol === ROLES.VETERINARIO && d.matricula.trim().length < 3) errores.matricula = 'Ingrese la matrícula profesional.'
  if ((esNuevo || d.password) && d.password.length < 6) errores.password = 'Debe tener al menos 6 caracteres.'
  return errores
}

// CU06.2 Gestionar Usuarios y Roles (RF18). Con `registro` funciona como edición: permite cambiar
// rol, matrícula, activar/desactivar la cuenta y restablecer la contraseña.
export default function UsuarioModal({ registro, usuarioActual, onClose, onGuardar }) {
  const esNuevo = !registro
  const esUnoMismo = registro && registro.id === usuarioActual.id
  const [datos, setDatos] = useState({
    usuario: registro?.usuario ?? '',
    nombre: registro?.nombre ?? '',
    rol: registro?.rol ?? '',
    matricula: registro?.matricula ?? '',
    activo: registro?.activo ?? true,
    password: '',
  })
  const [intentado, setIntentado] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  const errores = validar(datos, esNuevo)
  const ver = (campo) => intentado && errores[campo]
  const cambiar = (campo) => (e) => setDatos((d) => ({ ...d, [campo]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))

  const guardar = async () => {
    setIntentado(true)
    setError('')
    if (Object.keys(errores).length) return
    setEnviando(true)
    try {
      await onGuardar({ ...datos, usuario: datos.usuario.trim().toLowerCase(), nombre: datos.nombre.trim(), matricula: datos.matricula.trim() })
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
      title={esNuevo ? 'Nuevo Usuario' : 'Editar Usuario'}
      subtitle={esNuevo ? 'Alta de acceso al sistema con su rol' : `Usuario: ${registro.usuario}`}
      icon={esNuevo ? UserPlus : UserCog}
      footer={<BotonesModal onCancelar={onClose} onConfirmar={guardar} enviando={enviando} icono={Save} texto={esNuevo ? 'Crear usuario' : 'Guardar cambios'} />}
    >
      <div className="space-y-4">
        <Campo id="u-usuario" label="Usuario de acceso" requerido error={ver('usuario')} ayuda={esNuevo ? 'Minúsculas, números o puntos.' : 'El usuario de acceso no se puede modificar.'}>
          <input id="u-usuario" maxLength={20} value={datos.usuario} disabled={!esNuevo} onChange={cambiar('usuario')} className={`${inputCls} ${conError(ver('usuario'))}`} autoFocus={esNuevo} />
        </Campo>
        <Campo id="u-nombre" label="Nombre y apellido" requerido error={ver('nombre')}>
          <input id="u-nombre" maxLength={80} value={datos.nombre} onChange={cambiar('nombre')} className={`${inputCls} ${conError(ver('nombre'))}`} autoFocus={!esNuevo} />
        </Campo>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id="u-rol" label="Rol" requerido error={ver('rol')}>
            <select id="u-rol" value={datos.rol} onChange={cambiar('rol')} className={`${inputCls} ${conError(ver('rol'))}`}>
              <option value="">Seleccionar…</option>
              {Object.values(ROLES).map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </Campo>
          {datos.rol === ROLES.VETERINARIO && (
            <Campo id="u-matricula" label="Matrícula profesional" requerido error={ver('matricula')}>
              <input id="u-matricula" maxLength={20} value={datos.matricula} onChange={cambiar('matricula')} placeholder="MP 1234" className={`${inputCls} font-mono ${conError(ver('matricula'))}`} />
            </Campo>
          )}
        </div>
        <Campo id="u-password" label={esNuevo ? 'Contraseña' : 'Nueva contraseña'} requerido={esNuevo} error={ver('password')} ayuda={esNuevo ? undefined : 'Dejar en blanco para no modificarla.'}>
          <input id="u-password" type="password" maxLength={40} value={datos.password} onChange={cambiar('password')} className={`${inputCls} ${conError(ver('password'))}`} />
        </Campo>
        {!esNuevo && (
          <label className={`flex items-center gap-2 text-sm text-[#595959] ${esUnoMismo ? 'opacity-50' : ''}`}>
            <input type="checkbox" checked={datos.activo} disabled={esUnoMismo} onChange={cambiar('activo')} className="h-4 w-4 accent-[#00AEEF]" />
            Cuenta activa
          </label>
        )}
        {esUnoMismo && (
          <div className="flex items-start gap-2 rounded-xl bg-[#FBC02D]/10 p-3 text-xs text-[#92600a]">
            <ShieldAlert size={16} className="mt-0.5 shrink-0" />
            No podés desactivar ni quitarte el rol de Administrador a vos mismo/a.
          </div>
        )}
        {error && <Alerta>{error}</Alerta>}
      </div>
    </Modal>
  )
}
