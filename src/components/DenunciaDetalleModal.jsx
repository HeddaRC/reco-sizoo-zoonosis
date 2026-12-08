import { useEffect, useState } from 'react'
import { CheckCircle2, Clock, FileAudio, ImagePlus, Loader2, Save, ShieldAlert, UserCheck, X } from 'lucide-react'
import Modal from './Modal'
import { api } from '../api'
import { ROLES, TRANSICIONES_DENUNCIA } from '../data/constantes'
import { Alerta } from './form'
import { conError, inputCls } from '../data/formulario'

const TIPOS_FOTO = ['image/jpeg', 'image/png', 'image/webp']
const TIPOS_AUDIO = ['audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/webm', 'audio/ogg']
const MAX_BYTES = { Foto: 2 * 1024 * 1024, Audio: 8 * 1024 * 1024 }
const MAX_ARCHIVOS = 5

const leerArchivo = (archivo) =>
  new Promise((resolve, reject) => {
    const lector = new FileReader()
    lector.onload = () => resolve({ nombre: archivo.name, dataUrl: lector.result, tipo: TIPOS_FOTO.includes(archivo.type) ? 'Foto' : 'Audio', tamano: archivo.size })
    lector.onerror = () => reject(new Error(`No se pudo leer ${archivo.name}.`))
    lector.readAsDataURL(archivo)
  })

const COLOR_ESTADO = { Pendiente: 'bg-[#FBC02D]/20 text-[#92600a]', Notificado: 'bg-[#00AEEF]/15 text-[#0277bd]', Cerrado: 'bg-[#6EAE21]/15 text-[#4D7A17]' }

// CU04.2 (asignar inspector), CU04.3 (evidencia multimedia) y CU04.4 (cambio de estado) reunidos en
// un único expediente: es el seguimiento completo del caso que pide el inspector en terreno.
export default function DenunciaDetalleModal({ resumen, usuario, catalogos, onClose, onActualizado }) {
  const [detalle, setDetalle] = useState(null)
  const [error, setError] = useState('')

  const [inspectorSel, setInspectorSel] = useState('')
  const [asignando, setAsignando] = useState(false)
  const [errorAsignar, setErrorAsignar] = useState('')

  const [archivos, setArchivos] = useState([])
  const [errorArchivos, setErrorArchivos] = useState('')
  const [subiendo, setSubiendo] = useState(false)

  const [estadoNuevo, setEstadoNuevo] = useState('')
  const [actaInfraccion, setActaInfraccion] = useState('')
  const [detalleCambio, setDetalleCambio] = useState('')
  const [cambiandoEstado, setCambiandoEstado] = useState(false)
  const [intentadoEstado, setIntentadoEstado] = useState(false)
  const [errorEstado, setErrorEstado] = useState('')

  const cargar = () =>
    api
      .obtenerDenuncia(resumen.id)
      .then((d) => {
        setDetalle(d)
        setInspectorSel(d.inspector?.id ? String(d.inspector.id) : '')
        setEstadoNuevo('')
        setActaInfraccion(d.actaInfraccion ?? '')
        setDetalleCambio('')
        setIntentadoEstado(false)
        setError('')
      })
      .catch((e) => setError(e.message))

  useEffect(() => {
    cargar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumen.id])

  const avisarCambio = () => {
    cargar()
    onActualizado()
  }

  const puedeAsignar = usuario.rol === ROLES.ADMIN || usuario.rol === ROLES.ADMINISTRATIVO
  const transicionesPosibles = detalle ? TRANSICIONES_DENUNCIA[detalle.estado] ?? [] : []

  const asignar = async () => {
    setErrorAsignar('')
    if (!inspectorSel) return setErrorAsignar('Seleccione un inspector.')
    setAsignando(true)
    try {
      await api.asignarInspector(detalle.id, Number(inspectorSel))
      avisarCambio()
    } catch (e) {
      setErrorAsignar(e.message)
    } finally {
      setAsignando(false)
    }
  }

  const agregarArchivos = async (e) => {
    const nuevos = [...e.target.files]
    e.target.value = ''
    setErrorArchivos('')
    if (archivos.length + nuevos.length > MAX_ARCHIVOS) return setErrorArchivos(`Puede adjuntar hasta ${MAX_ARCHIVOS} archivos por vez.`)
    const invalido = nuevos.find((a) => !TIPOS_FOTO.includes(a.type) && !TIPOS_AUDIO.includes(a.type))
    if (invalido) return setErrorArchivos(`${invalido.name} no es una foto ni un audio admitido.`)
    try {
      const leidos = await Promise.all(nuevos.map(leerArchivo))
      const pesado = leidos.find((a) => a.tamano > MAX_BYTES[a.tipo])
      if (pesado) return setErrorArchivos(`${pesado.nombre} supera el tamaño máximo (${MAX_BYTES[pesado.tipo] / (1024 * 1024)} MB).`)
      setArchivos((prev) => [...prev, ...leidos])
    } catch (err) {
      setErrorArchivos(err.message)
    }
  }

  const subirEvidencia = async () => {
    setErrorArchivos('')
    if (archivos.length === 0) return setErrorArchivos('Agregue al menos una foto o nota de voz.')
    setSubiendo(true)
    try {
      await api.cargarEvidencia(
        detalle.id,
        archivos.map(({ dataUrl }) => ({ dataUrl })),
      )
      setArchivos([])
      avisarCambio()
    } catch (e) {
      setErrorArchivos(e.message)
    } finally {
      setSubiendo(false)
    }
  }

  const erroresEstado = {}
  if (!estadoNuevo) erroresEstado.estado = 'Seleccione el nuevo estado.'
  if (estadoNuevo === 'Notificado' && !actaInfraccion.trim()) erroresEstado.acta = 'Indique el acta de infracción (Ordenanza 2124/17).'
  const verEstado = (campo) => intentadoEstado && erroresEstado[campo]

  const actualizarEstado = async () => {
    setIntentadoEstado(true)
    setErrorEstado('')
    if (Object.keys(erroresEstado).length) return
    setCambiandoEstado(true)
    try {
      await api.cambiarEstadoDenuncia(detalle.id, estadoNuevo, actaInfraccion.trim(), detalleCambio.trim())
      avisarCambio()
    } catch (e) {
      setErrorEstado(e.message)
    } finally {
      setCambiandoEstado(false)
    }
  }

  return (
    <Modal open onClose={onClose} size="max-w-2xl" title={`Caso N° ${resumen.id}`} subtitle={resumen.motivo} icon={ShieldAlert}>
      {!detalle ? (
        <p className="flex items-center justify-center gap-2 p-10 text-sm text-[#595959]/80">
          {error ? <Alerta>{error}</Alerta> : (
            <>
              <Loader2 size={16} className="animate-spin" /> Cargando…
            </>
          )}
        </p>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${COLOR_ESTADO[detalle.estado] ?? 'bg-slate-100'}`}>{detalle.estado}</span>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-[#595959]">{detalle.canal}</span>
            <span className="text-xs text-[#595959]/70">{detalle.fechaHora}</span>
          </div>

          <div className="space-y-1 text-sm">
            <p>
              <span className="font-semibold text-[#595959]">Descripción:</span> {detalle.descripcion}
            </p>
            <p>
              <span className="font-semibold text-[#595959]">Dirección:</span> {detalle.direccion}
            </p>
            {detalle.animalDescripcion && (
              <p>
                <span className="font-semibold text-[#595959]">Animal:</span> {detalle.animalDescripcion}
              </p>
            )}
            <p>
              <span className="font-semibold text-[#595959]">Denunciante:</span>{' '}
              {detalle.denunciante?.nombre ? `${detalle.denunciante.nombre}${detalle.denunciante.telefono ? ` · ${detalle.denunciante.telefono}` : ''}` : 'Anónimo'}
            </p>
            {detalle.actaInfraccion && (
              <p className="rounded-xl bg-[#FBC02D]/10 p-3 text-[#92600a]">
                <span className="font-semibold">Acta de infracción:</span> {detalle.actaInfraccion}
              </p>
            )}
          </div>

          {/* CU04.2 Asignar Inspector */}
          {puedeAsignar && (
            <section className="rounded-xl bg-[#F8FAFC] p-4 ring-1 ring-slate-100">
              <p className="mb-2 text-sm font-semibold text-[#1859A8]">Inspector asignado</p>
              <div className="flex gap-2">
                <select value={inspectorSel} onChange={(e) => setInspectorSel(e.target.value)} className={inputCls}>
                  <option value="">Sin asignar</option>
                  {catalogos.inspectores.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.nombre}
                    </option>
                  ))}
                </select>
                <button
                  onClick={asignar}
                  disabled={asignando}
                  className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#1859A8] px-4 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50"
                >
                  {asignando ? <Loader2 size={16} className="animate-spin" /> : <UserCheck size={16} />} Asignar
                </button>
              </div>
              {errorAsignar && <p className="mt-2 text-xs text-[#EB2227]">{errorAsignar}</p>}
            </section>
          )}

          {/* CU04.3 Cargar Evidencia Multimedia */}
          <section className="space-y-3">
            <p className="text-sm font-semibold text-[#1859A8]">Evidencia multimedia</p>
            <div className="flex flex-wrap gap-2">
              {detalle.evidencias.map((ev) =>
                ev.tipo === 'Foto' ? (
                  <a key={ev.id} href={ev.url} target="_blank" rel="noreferrer" className="block h-20 w-20 overflow-hidden rounded-xl ring-1 ring-slate-200">
                    <img src={ev.url} alt="Evidencia" className="h-full w-full object-cover" />
                  </a>
                ) : (
                  <div key={ev.id} className="flex items-center gap-2 rounded-xl bg-[#F8FAFC] p-2 ring-1 ring-slate-200">
                    <FileAudio size={18} className="shrink-0 text-[#595959]" />
                    <audio controls src={ev.url} className="h-8 w-44" />
                  </div>
                ),
              )}
              {detalle.evidencias.length === 0 && <p className="text-xs text-[#595959]/70">Sin evidencia cargada todavía.</p>}
            </div>

            {detalle.estado !== 'Cerrado' && (
              <>
                <div className="flex flex-wrap gap-2">
                  {archivos.map((a, i) => (
                    <div key={i} className="flex items-center gap-2 rounded-xl bg-[#6EAE21]/10 px-3 py-1.5 text-xs">
                      {a.tipo === 'Foto' ? <ImagePlus size={14} /> : <FileAudio size={14} />} {a.nombre}
                      <button onClick={() => setArchivos((prev) => prev.filter((_, j) => j !== i))} aria-label={`Quitar ${a.nombre}`}>
                        <X size={13} />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border-2 border-dashed border-slate-200 px-4 py-2 text-xs font-semibold text-[#595959] hover:border-[#00AEEF] hover:text-[#00AEEF]">
                    <ImagePlus size={16} /> Agregar foto o audio
                    <input type="file" accept={[...TIPOS_FOTO, ...TIPOS_AUDIO].join(',')} multiple onChange={agregarArchivos} className="sr-only" />
                  </label>
                  {archivos.length > 0 && (
                    <button
                      onClick={subirEvidencia}
                      disabled={subiendo}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#00AEEF] px-4 py-2 text-xs font-semibold text-white hover:brightness-105 disabled:opacity-50"
                    >
                      {subiendo ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Subir {archivos.length}
                    </button>
                  )}
                </div>
                {errorArchivos && <p className="text-xs text-[#EB2227]">{errorArchivos}</p>}
                <p className="text-xs text-[#595959]/70">JPG/PNG/WEBP hasta 2 MB · MP3/M4A/WAV/WEBM/OGG hasta 8 MB.</p>
              </>
            )}
          </section>

          {/* CU04.4 Actualizar Estado de Reclamo */}
          {transicionesPosibles.length > 0 ? (
            <section className="space-y-3 rounded-xl bg-[#F8FAFC] p-4 ring-1 ring-slate-100">
              <p className="text-sm font-semibold text-[#1859A8]">Actualizar estado</p>
              <select value={estadoNuevo} onChange={(e) => setEstadoNuevo(e.target.value)} className={`${inputCls} ${conError(verEstado('estado'))}`}>
                <option value="">Seleccionar…</option>
                {transicionesPosibles.map((e) => (
                  <option key={e}>{e}</option>
                ))}
              </select>
              {estadoNuevo === 'Notificado' && (
                <div>
                  <textarea
                    rows={2}
                    maxLength={400}
                    value={actaInfraccion}
                    onChange={(e) => setActaInfraccion(e.target.value)}
                    placeholder="Infracción constatada (Ordenanza 2124/17) y plazo otorgado…"
                    className={`${inputCls} resize-none ${conError(verEstado('acta'))}`}
                  />
                  {verEstado('acta') && <p className="mt-1 text-xs text-[#EB2227]">{verEstado('acta')}</p>}
                </div>
              )}
              <textarea
                rows={2}
                maxLength={300}
                value={detalleCambio}
                onChange={(e) => setDetalleCambio(e.target.value)}
                placeholder="Observaciones del cambio de estado (opcional)…"
                className={`${inputCls} resize-none`}
              />
              {errorEstado && <Alerta>{errorEstado}</Alerta>}
              <button
                onClick={actualizarEstado}
                disabled={cambiandoEstado}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#00AEEF] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-[#00AEEF]/30 hover:brightness-105 disabled:opacity-50"
              >
                {cambiandoEstado ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />} Actualizar estado
              </button>
            </section>
          ) : (
            <p className="flex items-center gap-2 rounded-xl bg-[#6EAE21]/10 p-3 text-sm text-[#4D7A17]">
              <CheckCircle2 size={16} /> Caso cerrado. No admite más cambios de estado.
            </p>
          )}

          {/* Seguimiento del caso */}
          <section className="space-y-2">
            <p className="text-sm font-semibold text-[#1859A8]">Seguimiento del caso</p>
            <ol className="space-y-2 border-l-2 border-slate-100 pl-4">
              {detalle.historial.map((h, i) => (
                <li key={i} className="relative text-sm">
                  <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-[#00AEEF]" />
                  <p className="font-medium">
                    {h.estadoAnterior ? `${h.estadoAnterior} → ${h.estadoNuevo}` : h.estadoNuevo}
                    <span className="ml-2 inline-flex items-center gap-1 text-xs font-normal text-[#595959]/70">
                      <Clock size={11} /> {h.fechaHora}
                    </span>
                  </p>
                  <p className="text-xs text-[#595959]/80">
                    {h.usuario}
                    {h.detalle ? ` · ${h.detalle}` : ''}
                  </p>
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}
    </Modal>
  )
}
