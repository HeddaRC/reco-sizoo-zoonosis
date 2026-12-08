import { useEffect, useState } from 'react'
import { ArrowLeft, Cat, CloudUpload, Dog, FileText, Loader2, Save, Search, Wifi, WifiOff, X } from 'lucide-react'
import { api } from '../api'
import { ROLES } from '../data/constantes'
import { leerPendientes } from '../data/colaOffline'
import { Alerta, Campo } from './form'
import { conError, inputCls } from '../data/formulario'

function marcaTiempo() {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 19).replace('T', ' ')
}

function validar(d) {
  const errores = {}
  const n = d.animalNombre.trim()
  if (n.length < 1 || n.length > 60) errores.animalNombre = 'Ingrese el nombre o una referencia del animal.'
  if (!d.especie) errores.especie = 'Seleccione la especie.'
  if (!d.vacuna) errores.vacuna = 'Seleccione la vacuna.'
  if (d.lote.trim().length < 2) errores.lote = 'Ingrese el lote.'
  if (!d.idVeterinario) errores.idVeterinario = 'Seleccione el veterinario.'
  return errores
}

const formInicial = (campania, usuario) => ({
  animalNombre: '',
  especie: campania.especie === 'Ambas' ? '' : campania.especie,
  tutorNombre: '',
  tutorTelefono: '',
  vacuna: '',
  lote: '',
  idVeterinario: usuario.idVeterinario ? String(usuario.idVeterinario) : '',
  observaciones: '',
})

// CU03.2 Registrar Vacunación en Terreno (Offline). Si no hay conexión, el registro se guarda en
// el dispositivo (ver colaOffline.js) y queda pendiente para CU03.3 Sincronizar Datos Locales.
export default function VacunarView({ usuario, catalogos, version, onRegistrar }) {
  const [campanias, setCampanias] = useState(null)
  const [campaniaId, setCampaniaId] = useState(null)
  const [registros, setRegistros] = useState(null)
  const [pendientes, setPendientes] = useState(leerPendientes())
  const [online, setOnline] = useState(navigator.onLine)
  const [mascotaSel, setMascotaSel] = useState(null)
  const [buscarTexto, setBuscarTexto] = useState('')
  const [resultadosBusqueda, setResultadosBusqueda] = useState([])
  const [datos, setDatos] = useState(null)
  const [intentado, setIntentado] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  // RF11: el carnet lo emite el área administrativa (y la Jefatura)
  const puedeCarnet = usuario.rol === ROLES.ADMIN || usuario.rol === ROLES.ADMINISTRATIVO
  const descargarCarnet = (id) => {
    setError('')
    api.descargarCarnet(id).catch((e) => setError(e.message))
  }

  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])

  useEffect(() => {
    api
      .listarCampanias()
      .then(setCampanias)
      .catch(() => setCampanias([]))
  }, [version])

  useEffect(() => {
    if (!campaniaId) return
    api
      .listarVacunaciones(campaniaId)
      .then(setRegistros)
      .catch(() => setRegistros([]))
  }, [campaniaId, version])

  useEffect(() => {
    const texto = buscarTexto.trim()
    const id = setTimeout(() => {
      if (!texto) return setResultadosBusqueda([])
      api
        .listarMascotas(texto)
        .then(setResultadosBusqueda)
        .catch(() => setResultadosBusqueda([]))
    }, 250)
    return () => clearTimeout(id)
  }, [buscarTexto])

  const elegirCampania = (c) => {
    setCampaniaId(c.id)
    setDatos(formInicial(c, usuario))
    setMascotaSel(null)
    setRegistros(null)
    setIntentado(false)
    setError('')
  }

  if (!campanias)
    return (
      <p className="flex items-center justify-center gap-2 p-16 text-sm text-[#595959]/80">
        <Loader2 size={16} className="animate-spin" /> Cargando…
      </p>
    )

  const campaniasEnCurso = campanias.filter((c) => c.estado === 'En curso')
  const campania = campanias.find((c) => c.id === campaniaId)
  const pendientesCampania = pendientes.filter((p) => p.idCampania === campaniaId)

  const Encabezado = (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-sm text-[#595959]">Gestión de Campañas</p>
        <h1 className="text-2xl font-bold text-[#1859A8] sm:text-3xl">Registrar Vacunación en Terreno</h1>
      </div>
      <span
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
          online ? 'bg-[#6EAE21]/15 text-[#4D7A17]' : 'bg-[#FBC02D]/20 text-[#92600a]'
        }`}
      >
        {online ? <Wifi size={14} /> : <WifiOff size={14} />}
        {online ? 'Con conexión' : 'Sin conexión · modo offline'}
      </span>
    </div>
  )

  if (!campaniaId || !campania) {
    return (
      <div className="space-y-6">
        {Encabezado}
        {campaniasEnCurso.length === 0 ? (
          <div className="rounded-2xl bg-white p-8 text-center text-sm text-[#595959]/80 shadow-sm ring-1 ring-slate-100">
            No hay campañas "En curso" en este momento. Pedile a un Administrador que configure o active una (CU03.1).
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {campaniasEnCurso.map((c) => (
              <button
                key={c.id}
                onClick={() => elegirCampania(c)}
                className="rounded-2xl bg-white p-5 text-left shadow-sm ring-1 ring-slate-100 transition hover:ring-2 hover:ring-[#00AEEF]"
              >
                <p className="font-semibold text-[#1859A8]">{c.nombre}</p>
                <p className="mt-1 text-sm text-[#595959]">{c.lugar}</p>
                <p className="mt-2 text-xs font-semibold text-[#595959]/70">
                  {c.dosisAplicadas} / {c.metaDosis} dosis aplicadas
                </p>
              </button>
            ))}
          </div>
        )}
      </div>
    )
  }

  if (!datos)
    return (
      <p className="flex items-center justify-center gap-2 p-16 text-sm text-[#595959]/80">
        <Loader2 size={16} className="animate-spin" /> Cargando…
      </p>
    )

  const errores = validar(datos)
  const ver = (campo) => intentado && errores[campo]
  const cambiar = (campo) => (e) => setDatos((d) => ({ ...d, [campo]: e.target.value }))

  const elegirMascota = (m) => {
    setMascotaSel(m)
    setDatos((d) => ({ ...d, animalNombre: m.nombre, especie: m.especie, tutorNombre: m.tutor.nombre, tutorTelefono: '' }))
    setBuscarTexto('')
    setResultadosBusqueda([])
  }

  const registrar = async () => {
    setIntentado(true)
    setError('')
    if (Object.keys(errores).length) return
    setEnviando(true)
    const registro = {
      idLocal: crypto.randomUUID(),
      idCampania: campaniaId,
      idMascota: mascotaSel?.id ?? null,
      animalNombre: datos.animalNombre.trim(),
      especie: datos.especie,
      tutorNombre: datos.tutorNombre.trim(),
      tutorTelefono: datos.tutorTelefono.trim(),
      vacuna: datos.vacuna,
      lote: datos.lote.trim(),
      idVeterinario: Number(datos.idVeterinario),
      observaciones: datos.observaciones.trim(),
      fechaHora: marcaTiempo(),
    }
    try {
      await onRegistrar(campaniaId, registro)
      setDatos(formInicial(campania, usuario))
      setMascotaSel(null)
      setIntentado(false)
      setPendientes(leerPendientes())
    } catch (e) {
      setError(e.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="space-y-6">
      {Encabezado}

      <button onClick={() => setCampaniaId(null)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1859A8] hover:underline">
        <ArrowLeft size={15} /> Cambiar de campaña
      </button>

      <div className="rounded-2xl bg-[#1859A8]/5 px-4 py-3 text-sm">
        <p className="font-semibold text-[#1859A8]">{campania.nombre}</p>
        <p className="text-[#595959]">
          {campania.lugar} · {campania.dosisAplicadas} / {campania.metaDosis} dosis aplicadas
          {pendientesCampania.length > 0 && <span className="ml-2 font-semibold text-[#92600a]">· {pendientesCampania.length} sin sincronizar</span>}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <section className="space-y-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
          <h2 className="font-semibold text-[#1859A8]">Nueva dosis aplicada</h2>

          {!mascotaSel && (
            <div className="relative">
              <label className="relative block">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#595959]/60" />
                <input
                  value={buscarTexto}
                  onChange={(e) => setBuscarTexto(e.target.value)}
                  placeholder="Buscar mascota ya registrada (opcional)…"
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 pl-9 pr-3 text-sm text-[#595959] outline-none focus:border-[#00AEEF] focus:ring-2 focus:ring-[#00AEEF]/20"
                />
              </label>
              {resultadosBusqueda.length > 0 && (
                <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
                  {resultadosBusqueda.slice(0, 5).map((m) => (
                    <li key={m.id}>
                      <button onClick={() => elegirMascota(m)} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-[#F8FAFC]">
                        {m.especie === 'Felino' ? <Cat size={15} /> : <Dog size={15} />}
                        <span className="font-medium">{m.nombre}</span>
                        <span className="text-xs text-[#595959]/70">· {m.tutor.nombre}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {mascotaSel && (
            <div className="flex items-center justify-between rounded-xl bg-[#6EAE21]/10 px-3 py-2 text-sm">
              <span>
                Vinculado a <strong>{mascotaSel.nombre}</strong> ({mascotaSel.tutor.nombre})
              </span>
              <button
                onClick={() => {
                  setMascotaSel(null)
                  setDatos((d) => ({ ...d, animalNombre: '', tutorNombre: '', tutorTelefono: '' }))
                }}
                className="rounded-lg p-1 hover:bg-white/60"
                aria-label="Quitar vínculo"
              >
                <X size={15} />
              </button>
            </div>
          )}

          <Campo id="v-nombre" label="Animal" requerido error={ver('animalNombre')} ayuda="Nombre o una referencia (ej. 'Perro callejero, collar rojo').">
            <input id="v-nombre" maxLength={60} value={datos.animalNombre} onChange={cambiar('animalNombre')} disabled={Boolean(mascotaSel)} className={`${inputCls} ${conError(ver('animalNombre'))}`} />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id="v-especie" label="Especie" requerido error={ver('especie')}>
              <select id="v-especie" value={datos.especie} onChange={cambiar('especie')} disabled={Boolean(mascotaSel)} className={`${inputCls} ${conError(ver('especie'))}`}>
                <option value="">Seleccionar…</option>
                <option>Canino</option>
                <option>Felino</option>
              </select>
            </Campo>
            <Campo id="v-vacuna" label="Vacuna" requerido error={ver('vacuna')}>
              <select id="v-vacuna" value={datos.vacuna} onChange={cambiar('vacuna')} className={`${inputCls} ${conError(ver('vacuna'))}`}>
                <option value="">Seleccionar…</option>
                {catalogos.vacunas.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </Campo>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id="v-tutor" label="Tutor (opcional)" ayuda="Dejar en blanco si es un animal comunitario.">
              <input id="v-tutor" maxLength={80} value={datos.tutorNombre} onChange={cambiar('tutorNombre')} disabled={Boolean(mascotaSel)} className={inputCls} />
            </Campo>
            <Campo id="v-tel" label="Teléfono (opcional)">
              <input id="v-tel" maxLength={20} value={datos.tutorTelefono} onChange={cambiar('tutorTelefono')} className={inputCls} />
            </Campo>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id="v-lote" label="Lote de la vacuna" requerido error={ver('lote')}>
              <input id="v-lote" maxLength={20} value={datos.lote} onChange={cambiar('lote')} placeholder="LOT-2241" className={`${inputCls} font-mono ${conError(ver('lote'))}`} />
            </Campo>
            <Campo id="v-vet" label="Veterinario/a" requerido error={ver('idVeterinario')}>
              <select id="v-vet" value={datos.idVeterinario} onChange={cambiar('idVeterinario')} className={`${inputCls} ${conError(ver('idVeterinario'))}`}>
                <option value="">Seleccionar…</option>
                {catalogos.veterinarios.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.nombre}
                  </option>
                ))}
              </select>
            </Campo>
          </div>
          <Campo id="v-obs" label="Observaciones">
            <textarea id="v-obs" rows={2} maxLength={300} value={datos.observaciones} onChange={cambiar('observaciones')} className={`${inputCls} resize-none`} />
          </Campo>
          {error && <Alerta>{error}</Alerta>}
          <button
            onClick={registrar}
            disabled={enviando}
            className="min-h-[48px] inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#00AEEF] px-5 py-3 text-sm font-semibold text-white shadow-md shadow-[#00AEEF]/30 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {online ? <Save size={18} className={enviando ? 'animate-pulse' : ''} /> : <CloudUpload size={18} />}
            {online ? 'Registrar dosis' : 'Guardar en el dispositivo'}
          </button>
        </section>

        <section className="space-y-3">
          <h2 className="font-semibold text-[#1859A8]">Registradas en esta campaña</h2>
          <div className="max-h-[520px] space-y-2 overflow-y-auto rounded-2xl bg-white p-3 shadow-sm ring-1 ring-slate-100">
            {pendientesCampania.map((p) => (
              <div key={p.idLocal} className="flex items-center justify-between gap-2 rounded-xl bg-[#FBC02D]/10 px-3 py-2 text-sm">
                <div>
                  <p className="font-medium">{p.animalNombre}</p>
                  <p className="text-xs text-[#92600a]">{p.vacuna} · pendiente de sincronizar</p>
                </div>
                <CloudUpload size={16} className="shrink-0 text-[#92600a]" />
              </div>
            ))}
            {registros?.map((v) => (
              <div key={v.id} className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm hover:bg-[#F8FAFC]">
                <div>
                  <p className="font-medium">{v.animalNombre}</p>
                  <p className="text-xs text-[#595959]/80">
                    {v.vacuna} · {v.veterinario} · {v.fechaHora.slice(11, 16)} hs
                  </p>
                </div>
                {puedeCarnet && (
                  <button
                    onClick={() => descargarCarnet(v.id)}
                    title="Descargar carnet de vacunación (PDF)"
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-[#1859A8] hover:bg-[#1859A8]/5"
                  >
                    <FileText size={14} /> Carnet
                  </button>
                )}
              </div>
            ))}
            {!registros && (
              <p className="flex items-center justify-center gap-2 p-6 text-sm text-[#595959]/80">
                <Loader2 size={16} className="animate-spin" /> Cargando…
              </p>
            )}
            {registros?.length === 0 && pendientesCampania.length === 0 && <p className="p-6 text-center text-sm text-[#595959]/80">Todavía no se registraron dosis.</p>}
          </div>
        </section>
      </div>
    </div>
  )
}
