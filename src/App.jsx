import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, CheckCircle2, LogOut, Menu } from 'lucide-react'
import { api, onSesionVencida, sesionGuardada } from './api'
import { ESTADOS, buscarItemMenu, hoyISO } from './data/constantes'
import Login from './components/Login'
import Sidebar from './components/Sidebar'
import Inicio from './components/Inicio'
import Dashboard from './components/Dashboard'
import HistoriasView from './components/HistoriasView'
import AuditoriaView from './components/AuditoriaView'
import SesionView from './components/SesionView'
import Proximamente from './components/Proximamente'
import Franja from './components/Franja'
import NuevoTurnoModal from './components/NuevoTurnoModal'
import HistoriaClinicaModal from './components/HistoriaClinicaModal'
import CancelarModal from './components/CancelarModal'
import HistorialEstadosModal from './components/HistorialEstadosModal'
import CiudadanosView from './components/CiudadanosView'
import CiudadanoModal from './components/CiudadanoModal'
import MascotasView from './components/MascotasView'
import MascotaModal from './components/MascotaModal'
import HistorialClinicoModal from './components/HistorialClinicoModal'
import PPPView from './components/PPPView'
import PPPModal from './components/PPPModal'
import UsuariosView from './components/UsuariosView'
import UsuarioModal from './components/UsuarioModal'
import CampaniasView from './components/CampaniasView'
import CampaniaModal from './components/CampaniaModal'
import VacunarView from './components/VacunarView'
import SincronizarView from './components/SincronizarView'
import { encolar, leerPendientes, quitarDeCola, sinConexion } from './data/colaOffline'
import DenunciasView from './components/DenunciasView'
import DenunciaModal from './components/DenunciaModal'
import DenunciaDetalleModal from './components/DenunciaDetalleModal'
import MapaCalorView from './components/MapaCalorView'
import ReporteEpidemiologicoView from './components/ReporteEpidemiologicoView'

const iniciales = (nombre) =>
  nombre
    .replace(/^(Dra?\.)\s*/, '')
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase()

export default function App() {
  const [usuario, setUsuario] = useState(() => sesionGuardada()?.usuario ?? null)
  const [catalogos, setCatalogos] = useState(null)
  const [actual, setActual] = useState('inicio') // código del caso de uso seleccionado en el menú
  const [vista, setVista] = useState('inicio')
  const [fecha, setFecha] = useState(hoyISO())
  const [turnos, setTurnos] = useState(null)
  const [version, setVersion] = useState(0) // se incrementa para volver a consultar la base
  const [menuAbierto, setMenuAbierto] = useState(false)
  const [nuevoTurno, setNuevoTurno] = useState(null) // { dni } cuando el modal está abierto
  const [turnoHistoria, setTurnoHistoria] = useState(null)
  const [turnoCancelar, setTurnoCancelar] = useState(null)
  const [turnoHistorial, setTurnoHistorial] = useState(null)
  const [toast, setToast] = useState(null)
  const [dniMascotas, setDniMascotas] = useState('') // tutor a mostrar en CU01.2
  const [modalCiudadano, setModalCiudadano] = useState(null) // { ciudadano?, dniInicial? }
  const [modalMascota, setModalMascota] = useState(null) // { tutor, mascota? } cuando el modal está abierto
  const [historialAnimal, setHistorialAnimal] = useState(null) // mascota cuyo historial clínico se está viendo
  const [pppAbierto, setPppAbierto] = useState(false)
  const [modalUsuario, setModalUsuario] = useState(null) // { registro? } cuando el modal está abierto
  const [modalCampania, setModalCampania] = useState(null) // { campania? } cuando el modal está abierto
  const [nuevaDenuncia, setNuevaDenuncia] = useState(false)
  const [detalleDenuncia, setDetalleDenuncia] = useState(null) // resumen de la denuncia cuyo expediente se está viendo

  const avisar = (mensaje, tipo = 'ok') => setToast({ mensaje, tipo, id: Date.now() })

  useEffect(() => {
    onSesionVencida(() => {
      setUsuario(null)
      avisar('La sesión venció. Vuelva a iniciar sesión.', 'error')
    })
  }, [])

  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), 4000)
    return () => clearTimeout(id)
  }, [toast])

  useEffect(() => {
    if (!usuario) return
    api
      .catalogos()
      .then(setCatalogos)
      .catch((e) => avisar(e.message, 'error'))
  }, [usuario])

  useEffect(() => {
    if (!usuario || vista !== 'turnos') return
    let vigente = true
    api
      .turnosDelDia(fecha)
      .then((r) => vigente && setTurnos(r))
      .catch((e) => {
        if (!vigente) return
        setTurnos([])
        avisar(e.message, 'error')
      })
    return () => {
      vigente = false
    }
  }, [usuario, vista, fecha, version])

  const refrescar = () => setVersion((v) => v + 1)

  const navegar = (item) => {
    setMenuAbierto(false)
    if (item.vista === 'nuevo') return setNuevoTurno({ dni: '' })
    setActual(item.cu)
    setVista(item.vista ?? 'proximamente')
    setDniMascotas('')
  }

  const irAMascotas = (dni) => {
    setDniMascotas(dni)
    setActual('CU01.2')
    setVista('mascotas')
  }

  // CU01.1: alta o actualización según el modal esté editando un ciudadano existente
  const guardarCiudadano = async (datos) => {
    const editando = modalCiudadano.ciudadano
    const c = editando ? await api.actualizarCiudadano(editando.dni, datos) : await api.crearCiudadano(datos)
    setModalCiudadano(null)
    refrescar()
    avisar(editando ? `Datos de ${c.nombre} actualizados` : `${c.nombre} registrado/a en el padrón`)
    if (!editando && vista === 'mascotas') irAMascotas(c.dni)
  }

  // CU01.2: alta o actualización según el modal esté editando una mascota existente (ej. cargar el
  // microchip más adelante si no se tuvo al momento del alta)
  const guardarMascota = async (datos) => {
    const editando = modalMascota.mascota
    const m = editando ? await api.actualizarMascota(editando.id, datos) : await api.crearMascota(datos)
    setModalMascota(null)
    refrescar()
    avisar(editando ? `Datos de ${m.nombre} actualizados` : `${m.nombre} registrado/a y vinculado/a a su tutor`)
  }

  // CU01.3
  const guardarPPP = async (datos) => {
    await api.registrarPPP(datos)
    setPppAbierto(false)
    refrescar()
    avisar(`PPP registrado con microchip ${datos.microchip}`)
  }

  // CU06.2: alta o actualización según el modal esté editando un usuario existente
  const guardarUsuario = async (datos) => {
    const editando = modalUsuario.registro
    const u = editando ? await api.actualizarUsuario(editando.id, datos) : await api.crearUsuario(datos)
    setModalUsuario(null)
    refrescar()
    avisar(editando ? `Datos de ${u.nombre} actualizados` : `Usuario ${u.usuario} creado con rol ${u.rol}`)
  }

  // CU03.1: alta o actualización (incluye cambio de estado) según el modal esté editando una campaña existente
  const guardarCampania = async (datos) => {
    const editando = modalCampania.campania
    const c = editando ? await api.actualizarCampania(editando.id, datos) : await api.crearCampania(datos)
    setModalCampania(null)
    refrescar()
    avisar(editando ? `Campaña "${c.nombre}" actualizada` : `Campaña "${c.nombre}" creada`)
  }

  // CU03.2: intenta registrar la dosis en el servidor; sin conexión, queda guardada en el
  // dispositivo (RNF de conectividad intermitente en terreno) para sincronizarse luego (CU03.3)
  const registrarVacunacion = async (idCampania, registro) => {
    if (navigator.onLine) {
      try {
        await api.registrarVacunacion(idCampania, registro)
        refrescar()
        avisar(`${registro.animalNombre} vacunado/a · dosis registrada`)
        return
      } catch (e) {
        if (!sinConexion(e)) throw e
      }
    }
    encolar(registro)
    avisar('Sin conexión: la dosis quedó guardada en el dispositivo y se sincronizará cuando vuelva la señal.')
  }

  // CU03.3: reenvía cada registro pendiente; los que confirma el servidor salen de la cola local
  const sincronizarPendientes = useCallback(async (pendientes) => {
    const resultados = []
    for (const reg of pendientes) {
      try {
        await api.registrarVacunacion(reg.idCampania, reg)
        quitarDeCola(reg.idLocal)
        resultados.push({ idLocal: reg.idLocal, ok: true })
      } catch (e) {
        resultados.push({ idLocal: reg.idLocal, ok: false, error: e.message })
      }
    }
    refrescar()
    const exitosos = resultados.filter((r) => r.ok).length
    avisar(exitosos ? `${exitosos} de ${pendientes.length} registro${pendientes.length === 1 ? '' : 's'} sincronizados` : 'No se pudo sincronizar ningún registro.', exitosos === resultados.length ? 'ok' : 'error')
    return resultados
  }, [])

  // RF10: ya no depende de que alguien abra "Sincronizar ahora" — al detectar conexión (o al
  // entrar ya conectado con registros guardados de una sesión offline anterior) reintenta solo.
  useEffect(() => {
    if (!usuario) return
    const sincronizarSiHayPendientes = () => {
      const pendientes = leerPendientes()
      if (pendientes.length > 0) sincronizarPendientes(pendientes)
    }
    if (navigator.onLine) sincronizarSiHayPendientes()
    window.addEventListener('online', sincronizarSiHayPendientes)
    return () => window.removeEventListener('online', sincronizarSiHayPendientes)
  }, [usuario, sincronizarPendientes])

  // CU04.1: alta de un ticket de denuncia
  const guardarDenuncia = async (datos) => {
    const d = await api.crearDenuncia(datos)
    setNuevaDenuncia(false)
    refrescar()
    avisar(`Caso N° ${d.id} generado (${d.motivo})`)
  }

  const ingresar = (u) => {
    setUsuario(u)
    setActual('inicio')
    setVista('inicio')
    avisar(`Bienvenido/a, ${u.nombre}`)
  }

  const salir = async () => {
    await api.logout()
    setUsuario(null)
    setCatalogos(null)
  }

  // CU02.2: cambio de estado persistido en la base de datos
  const cambiarEstado = async (turno, estado, motivo, mensaje) => {
    try {
      await api.cambiarEstado(turno.numero, estado, motivo)
      avisar(mensaje)
      refrescar()
    } catch (e) {
      avisar(e.message, 'error')
    }
  }

  const onAction = (accion, turno) => {
    switch (accion) {
      case 'quirofano':
        return cambiarEstado(turno, ESTADOS.EN_QUIROFANO, '', `${turno.mascota.nombre} ingresó a quirófano`)
      case 'ausente':
        return cambiarEstado(turno, ESTADOS.AUSENTE, '', `Turno N° ${turno.numero} marcado como ausente · cupo liberado`)
      case 'realizado':
        return cambiarEstado(turno, ESTADOS.REALIZADO, '', `Cirugía de ${turno.mascota.nombre} finalizada · Historia clínica habilitada`)
      case 'cancelar':
        return setTurnoCancelar(turno)
      case 'reprogramar':
        return setNuevoTurno({ dni: turno.tutor.dni })
      case 'historial':
        return setTurnoHistorial(turno)
      case 'historia':
      case 'ver':
        return setTurnoHistoria(turno)
    }
  }

  const confirmarCancelacion = async (motivo) => {
    const turno = turnoCancelar
    await api.cambiarEstado(turno.numero, ESTADOS.CANCELADO, motivo)
    setTurnoCancelar(null)
    avisar(`Turno N° ${turno.numero} cancelado · cupo liberado`)
    refrescar()
  }

  // CU02.1: los errores de validación los muestra el propio modal
  const confirmarTurno = async (datos) => {
    const turno = await api.asignarTurno(datos)
    setNuevoTurno(null)
    setActual('CU02.2')
    setVista('turnos')
    setFecha(turno.fecha)
    refrescar()
    avisar(`Turno N° ${turno.numero} confirmado para ${turno.mascota.nombre} el ${turno.fecha.split('-').reverse().join('/')} a las ${turno.hora} hs`)
  }

  // CU02.3
  const guardarHistoria = async (turno, historia) => {
    await api.cargarHistoria(turno.numero, historia)
    setTurnoHistoria(null)
    refrescar()
    avisar(`Historia clínica de ${turno.mascota.nombre} guardada`)
  }

  const cerrarNuevo = useCallback(() => setNuevoTurno(null), [])
  const cerrarHistoria = useCallback(() => setTurnoHistoria(null), [])
  const cerrarCancelar = useCallback(() => setTurnoCancelar(null), [])
  const cerrarHistorial = useCallback(() => setTurnoHistorial(null), [])
  const cerrarCiudadano = useCallback(() => setModalCiudadano(null), [])
  const cerrarMascota = useCallback(() => setModalMascota(null), [])
  const cerrarHistorialAnimal = useCallback(() => setHistorialAnimal(null), [])
  const cerrarPPP = useCallback(() => setPppAbierto(false), [])
  const cerrarUsuario = useCallback(() => setModalUsuario(null), [])
  const cerrarCampania = useCallback(() => setModalCampania(null), [])
  const cerrarNuevaDenuncia = useCallback(() => setNuevaDenuncia(false), [])
  const cerrarDetalleDenuncia = useCallback(() => setDetalleDenuncia(null), [])

  const toastEl = toast && (
    <div
      key={toast.id}
      role="status"
      className={`fixed bottom-4 left-1/2 z-[60] flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center gap-3 rounded-xl px-4 py-3 text-sm text-white shadow-2xl ${
        toast.tipo === 'error' ? 'bg-[#EB2227]' : 'bg-[#1859A8]'
      }`}
    >
      {toast.tipo === 'error' ? <AlertCircle size={18} className="shrink-0" /> : <CheckCircle2 size={18} className="shrink-0 text-[#6EAE21]" />}
      {toast.mensaje}
    </div>
  )

  if (!usuario)
    return (
      <>
        <Login onIngreso={ingresar} />
        {toastEl}
      </>
    )

  const item = buscarItemMenu(actual)
  const migas = item ? [item.grupo.titulo, item.label] : ['Inicio']

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      <Sidebar
        actual={nuevoTurno ? 'CU02.1' : actual}
        rol={usuario.rol}
        onNavigate={navegar}
        open={menuAbierto}
        onClose={() => setMenuAbierto(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 bg-[#1859A8] px-4 py-3 text-white sm:px-6 lg:bg-white lg:text-[#1859A8] lg:shadow-sm">
          <div className="flex min-w-0 items-center gap-3">
            <button onClick={() => setMenuAbierto(true)} className="rounded-lg p-1.5 hover:bg-white/15 lg:hidden" aria-label="Abrir menú">
              <Menu size={22} />
            </button>
            <p className="truncate text-sm font-semibold">
              Zoonosis
              {migas.map((m) => (
                <span key={m}>
                  {' '}
                  <span className="opacity-60">/</span> {m}
                </span>
              ))}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <div className="hidden items-center gap-2 sm:flex">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-[#00AEEF] text-xs font-bold text-white">{iniciales(usuario.nombre)}</span>
              <span className="leading-tight">
                <span className="block text-sm font-medium lg:text-[#595959]">{usuario.nombre}</span>
                <span className="block text-[11px] opacity-70 lg:text-[#595959]">{usuario.rol}</span>
              </span>
            </div>
            <button onClick={salir} className="rounded-lg p-2 hover:bg-[#00AEEF]/10" aria-label="Cerrar sesión" title="Cerrar sesión">
              <LogOut size={18} />
            </button>
          </div>
          <Franja className="absolute inset-x-0 bottom-0" />
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-6xl">
            {vista === 'inicio' && <Inicio usuario={usuario} onNavigate={navegar} />}
            {vista === 'turnos' && (
              <Dashboard
                turnos={turnos}
                fecha={fecha}
                onFecha={setFecha}
                usuario={usuario}
                onNuevoTurno={() => setNuevoTurno({ dni: '' })}
                onAction={onAction}
              />
            )}
            {vista === 'historias' && <HistoriasView usuario={usuario} version={version} onAbrir={setTurnoHistoria} />}
            {vista === 'ciudadanos' && (
              <CiudadanosView
                version={version}
                onNuevo={() => setModalCiudadano({})}
                onEditar={(c) => setModalCiudadano({ ciudadano: c })}
                onVerMascotas={irAMascotas}
              />
            )}
            {vista === 'mascotas' && (
              <MascotasView
                key={dniMascotas}
                dniInicial={dniMascotas}
                version={version}
                onNuevaMascota={() => setModalMascota({})}
                onEditarMascota={(tutor, mascota) => setModalMascota({ tutor, mascota })}
                onVerHistorial={setHistorialAnimal}
              />
            )}
            {vista === 'ppp' && <PPPView usuario={usuario} version={version} onRegistrar={() => setPppAbierto(true)} />}
            {vista === 'campanias' && (
              <CampaniasView usuario={usuario} version={version} onNueva={() => setModalCampania({})} onEditar={(campania) => setModalCampania({ campania })} />
            )}
            {vista === 'vacunar' && catalogos && <VacunarView usuario={usuario} catalogos={catalogos} version={version} onRegistrar={registrarVacunacion} />}
            {vista === 'sincronizar' && <SincronizarView version={version} onSincronizar={sincronizarPendientes} />}
            {vista === 'denuncias' && (
              <DenunciasView usuario={usuario} version={version} onNuevo={() => setNuevaDenuncia(true)} onAbrir={setDetalleDenuncia} />
            )}
            {vista === 'mapa-calor' && <MapaCalorView version={version} />}
            {vista === 'reporte-epidemiologico' && <ReporteEpidemiologicoView />}
            {vista === 'usuarios' && (
              <UsuariosView usuarioActual={usuario} version={version} onNuevo={() => setModalUsuario({})} onEditar={(registro) => setModalUsuario({ registro })} />
            )}
            {vista === 'auditoria' && <AuditoriaView />}
            {vista === 'sesion' && <SesionView usuario={usuario} onLogout={salir} />}
            {vista === 'proximamente' && item && <Proximamente item={item} onVolver={() => navegar({ cu: 'inicio', vista: 'inicio' })} />}
          </div>
        </main>
      </div>

      {nuevoTurno && catalogos && (
        <NuevoTurnoModal sedes={catalogos.sedes} dniInicial={nuevoTurno.dni} onClose={cerrarNuevo} onConfirm={confirmarTurno} />
      )}
      {turnoHistoria && catalogos && (
        <HistoriaClinicaModal turno={turnoHistoria} usuario={usuario} catalogos={catalogos} onClose={cerrarHistoria} onGuardar={guardarHistoria} />
      )}
      {turnoCancelar && <CancelarModal turno={turnoCancelar} onClose={cerrarCancelar} onConfirm={confirmarCancelacion} />}
      {turnoHistorial && <HistorialEstadosModal turno={turnoHistorial} onClose={cerrarHistorial} />}
      {modalCiudadano && (
        <CiudadanoModal ciudadano={modalCiudadano.ciudadano} dniInicial={modalCiudadano.dniInicial} onClose={cerrarCiudadano} onGuardar={guardarCiudadano} />
      )}
      {modalMascota && (
        <MascotaModal
          tutor={modalMascota.tutor}
          mascota={modalMascota.mascota}
          onClose={cerrarMascota}
          onGuardar={guardarMascota}
          onRegistrarCiudadano={(dni) => {
            setModalMascota(null)
            setModalCiudadano({ dniInicial: dni })
          }}
        />
      )}
      {historialAnimal && <HistorialClinicoModal mascota={historialAnimal} onClose={cerrarHistorialAnimal} />}
      {pppAbierto && <PPPModal onClose={cerrarPPP} onGuardar={guardarPPP} />}
      {modalUsuario && (
        <UsuarioModal registro={modalUsuario.registro} usuarioActual={usuario} onClose={cerrarUsuario} onGuardar={guardarUsuario} />
      )}
      {modalCampania && catalogos && (
        <CampaniaModal campania={modalCampania.campania} catalogos={catalogos} onClose={cerrarCampania} onGuardar={guardarCampania} />
      )}
      {nuevaDenuncia && catalogos && <DenunciaModal catalogos={catalogos} onClose={cerrarNuevaDenuncia} onGuardar={guardarDenuncia} />}
      {detalleDenuncia && catalogos && (
        <DenunciaDetalleModal resumen={detalleDenuncia} usuario={usuario} catalogos={catalogos} onClose={cerrarDetalleDenuncia} onActualizado={refrescar} />
      )}

      {toastEl}
    </div>
  )
}
