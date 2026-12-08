import { useState } from 'react'
import { Loader2, Megaphone, Save, Search } from 'lucide-react'
import Modal from './Modal'
import { api } from '../api'
import { Alerta, BotonesModal, Campo } from './form'
import { conError, inputCls } from '../data/formulario'

function validar(d) {
  const errores = {}
  if (!d.canal) errores.canal = 'Seleccione el canal de ingreso.'
  if (!d.motivo) errores.motivo = 'Seleccione el motivo.'
  const desc = d.descripcion.trim()
  if (desc.length < 10 || desc.length > 500) errores.descripcion = 'Entre 10 y 500 caracteres.'
  const dir = d.direccion.trim()
  if (dir.length < 3 || dir.length > 150) errores.direccion = 'Ingrese la dirección o referencia.'
  const dni = d.dni.replace(/\D/g, '')
  if (dni && !/^\d{7,8}$/.test(dni)) errores.dni = 'El DNI debe tener 7 u 8 dígitos.'
  if (d.animalDescripcion.length > 300) errores.animalDescripcion = 'Hasta 300 caracteres.'
  return errores
}

// CU04.1 Generar Ticket desde Bot: alta de un reclamo ingresado por WhatsApp, Mesa de Entradas o
// portal. El denunciante y el animal son datos libres (sin FK a padrón/mascota): la mayoría de los
// reclamos son por animales sueltos o de terceros, no mascotas empadronadas por su propio tutor.
export default function DenunciaModal({ catalogos, onClose, onGuardar }) {
  const [datos, setDatos] = useState({ canal: '', motivo: '', descripcion: '', direccion: '', dni: '', nombre: '', telefono: '', animalDescripcion: '' })
  const [buscando, setBuscando] = useState(false)
  const [intentado, setIntentado] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  const errores = validar(datos)
  const ver = (campo) => intentado && errores[campo]
  const cambiar = (campo) => (e) => setDatos((d) => ({ ...d, [campo]: e.target.value }))

  const buscarDenunciante = async () => {
    const limpio = datos.dni.replace(/\D/g, '')
    if (!/^\d{7,8}$/.test(limpio)) return
    setBuscando(true)
    try {
      const c = await api.buscarCiudadano(limpio)
      setDatos((d) => ({ ...d, nombre: c.nombre, telefono: c.telefono }))
    } catch {
      // DNI no encontrado en el padrón: el dato del denunciante es libre, se continúa igual
    } finally {
      setBuscando(false)
    }
  }

  const guardar = async () => {
    setIntentado(true)
    setError('')
    if (Object.keys(errores).length) return
    setEnviando(true)
    try {
      await onGuardar({
        canal: datos.canal,
        motivo: datos.motivo,
        descripcion: datos.descripcion.trim(),
        direccion: datos.direccion.trim(),
        animalDescripcion: datos.animalDescripcion.trim(),
        denunciante: { dni: datos.dni.replace(/\D/g, ''), nombre: datos.nombre.trim(), telefono: datos.telefono.trim() },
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
      title="Nuevo Ticket de Denuncia"
      subtitle="Reclamo ingresado por el Bot de WhatsApp, Mesa de Entradas o el portal"
      icon={Megaphone}
      footer={<BotonesModal onCancelar={onClose} onConfirmar={guardar} enviando={enviando} icono={Save} texto="Generar ticket" />}
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id="dn-canal" label="Canal de ingreso" requerido error={ver('canal')}>
            <select id="dn-canal" value={datos.canal} onChange={cambiar('canal')} className={`${inputCls} ${conError(ver('canal'))}`} autoFocus>
              <option value="">Seleccionar…</option>
              {catalogos.canalesDenuncia.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Campo>
          <Campo id="dn-motivo" label="Motivo" requerido error={ver('motivo')}>
            <select id="dn-motivo" value={datos.motivo} onChange={cambiar('motivo')} className={`${inputCls} ${conError(ver('motivo'))}`}>
              <option value="">Seleccionar…</option>
              {catalogos.motivosDenuncia.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </Campo>
        </div>
        <Campo id="dn-desc" label="Descripción del reclamo" requerido error={ver('descripcion')}>
          <textarea id="dn-desc" rows={3} maxLength={500} value={datos.descripcion} onChange={cambiar('descripcion')} className={`${inputCls} resize-none ${conError(ver('descripcion'))}`} />
        </Campo>
        <Campo id="dn-dir" label="Dirección / referencia del hecho" requerido error={ver('direccion')}>
          <input id="dn-dir" maxLength={150} value={datos.direccion} onChange={cambiar('direccion')} placeholder="Calle 48 N° 215, entre…" className={`${inputCls} ${conError(ver('direccion'))}`} />
        </Campo>
        <Campo id="dn-animal" label="Descripción del animal (opcional)" ayuda="Especie, color, tamaño: suele tratarse de un animal no empadronado.">
          <textarea id="dn-animal" rows={2} maxLength={300} value={datos.animalDescripcion} onChange={cambiar('animalDescripcion')} className={`${inputCls} resize-none`} />
        </Campo>

        <div className="rounded-xl bg-[#F8FAFC] p-4 ring-1 ring-slate-100">
          <p className="mb-3 text-sm font-medium text-[#595959]">Denunciante (opcional)</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id="dn-dni" label="DNI" error={ver('dni')} ayuda="Si está en el padrón, autocompleta nombre y teléfono.">
              <div className="flex gap-2">
                <input id="dn-dni" inputMode="numeric" maxLength={10} value={datos.dni} onChange={cambiar('dni')} className={`${inputCls} ${conError(ver('dni'))}`} />
                <button
                  type="button"
                  onClick={buscarDenunciante}
                  disabled={buscando || !datos.dni.trim()}
                  className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#1859A8] px-4 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50"
                >
                  {buscando ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
                </button>
              </div>
            </Campo>
            <Campo id="dn-tel" label="Teléfono">
              <input id="dn-tel" maxLength={20} value={datos.telefono} onChange={cambiar('telefono')} className={inputCls} />
            </Campo>
          </div>
          <div className="mt-4">
            <Campo id="dn-nombre" label="Nombre">
              <input id="dn-nombre" maxLength={80} value={datos.nombre} onChange={cambiar('nombre')} className={inputCls} />
            </Campo>
          </div>
        </div>
        {error && <Alerta>{error}</Alerta>}
      </div>
    </Modal>
  )
}
