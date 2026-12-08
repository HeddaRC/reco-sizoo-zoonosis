import { useEffect, useState } from 'react'
import { ArrowRight, CalendarCheck, CheckCircle2, ClipboardPen, Megaphone, Scissors, Siren } from 'lucide-react'
import { api } from '../api'
import { ESTADOS, ESTADOS_DENUNCIA, MENU, ROLES, hoyISO } from '../data/constantes'

function Kpi({ icon: Icon, label, value, accent }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
      <span className={`grid h-11 w-11 place-items-center rounded-xl text-white ${accent}`}>
        <Icon size={20} />
      </span>
      <div>
        <p className="text-2xl font-bold leading-none text-[#1859A8]">{value ?? '–'}</p>
        <p className="mt-1 text-xs font-medium text-[#595959]">{label}</p>
      </div>
    </div>
  )
}

// Entorno principal: resumen del día y acceso a todos los paquetes del sistema
export default function Inicio({ usuario, onNavigate }) {
  const esInspector = usuario.rol === ROLES.INSPECTOR
  const [turnos, setTurnos] = useState(null)
  const [denuncias, setDenuncias] = useState(null)

  useEffect(() => {
    if (esInspector) api.listarDenuncias().then(setDenuncias).catch(() => setDenuncias([]))
    else api.turnosDelDia(hoyISO()).then(setTurnos).catch(() => setTurnos([]))
  }, [esInspector])

  const contar = (fn) => turnos?.filter(fn).length
  const contarDenuncias = (fn) => denuncias?.filter(fn).length
  const fechaLarga = new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm capitalize text-[#595959]">{fechaLarga}</p>
        <h1 className="text-2xl font-bold text-[#1859A8] sm:text-3xl">Hola, {usuario.nombre}</h1>
        <p className="text-sm text-[#595959]">Rol: {usuario.rol}</p>
      </div>

      {esInspector ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Kpi icon={Siren} label="Casos asignados" value={denuncias?.length} accent="bg-[#1859A8]" />
          <Kpi icon={Megaphone} label="Pendientes" value={contarDenuncias((d) => d.estado === ESTADOS_DENUNCIA.PENDIENTE)} accent="bg-[#FBC02D]" />
          <Kpi icon={ClipboardPen} label="Notificados" value={contarDenuncias((d) => d.estado === ESTADOS_DENUNCIA.NOTIFICADO)} accent="bg-[#00AEEF]" />
          <Kpi icon={CheckCircle2} label="Cerrados" value={contarDenuncias((d) => d.estado === ESTADOS_DENUNCIA.CERRADO)} accent="bg-[#6EAE21]" />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Kpi icon={CalendarCheck} label="Turnos de hoy" value={turnos?.length} accent="bg-[#1859A8]" />
          <Kpi icon={Scissors} label="En quirófano" value={contar((t) => t.estado === ESTADOS.EN_QUIROFANO)} accent="bg-[#00AEEF]" />
          <Kpi icon={CheckCircle2} label="Realizadas" value={contar((t) => t.estado === ESTADOS.REALIZADO)} accent="bg-[#6EAE21]" />
          <Kpi
            icon={ClipboardPen}
            label="Historias pendientes"
            value={contar((t) => t.estado === ESTADOS.REALIZADO && !t.tieneHistoria)}
            accent="bg-[#FBC02D]"
          />
        </div>
      )}

      <section>
        <h2 className="mb-3 text-lg font-semibold text-[#1859A8]">Módulos del sistema</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {MENU.map(({ cu, titulo, icon: Icon, items }) => {
            const disponibles = items.filter((i) => i.vista && (!i.roles || i.roles.includes(usuario.rol)))
            return (
              <div key={cu} className="flex flex-col rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
                <div className="mb-3 flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#00AEEF]/10 text-[#00AEEF]">
                    <Icon size={20} />
                  </span>
                  <p className="font-semibold text-[#1859A8]">{titulo}</p>
                </div>
                <ul className="flex-1 space-y-1">
                  {items.map((item) => {
                    const habilitado = disponibles.includes(item)
                    return (
                      <li key={item.cu}>
                        <button
                          onClick={() => onNavigate(item)}
                          disabled={item.vista && !habilitado}
                          className={`group flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition ${
                            habilitado ? 'text-[#595959] hover:bg-[#F8FAFC] hover:text-[#00AEEF]' : 'text-[#595959]/50 disabled:cursor-not-allowed'
                          }`}
                        >
                          <span>{item.label}</span>
                          {habilitado ? (
                            <ArrowRight size={14} className="shrink-0 opacity-0 transition group-hover:opacity-100" />
                          ) : (
                            !item.vista && <span className="shrink-0 text-[10px] uppercase tracking-wider">Próx.</span>
                          )}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
