import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Ban, CalendarPlus, CheckCircle2, ClipboardPen, Eye, History, MoreVertical, Scissors, UserX } from 'lucide-react'
import { ESTADOS, ROLES } from '../data/constantes'

const { ADMIN, ADMINISTRATIVO, VETERINARIO } = ROLES

// Acciones disponibles según el estado actual del turno (Diagrama de Estados) y el rol del usuario
const ACCIONES = {
  [ESTADOS.PROGRAMADO]: [
    { id: 'quirofano', label: "Pasar a 'En Quirófano'", icon: Scissors, color: 'text-[#00AEEF]', roles: [ADMIN, VETERINARIO] },
    { id: 'ausente', label: "Marcar como 'Ausente'", icon: UserX, color: 'text-[#EB2227]', roles: [ADMIN, ADMINISTRATIVO, VETERINARIO] },
    { id: 'cancelar', label: 'Cancelar turno', icon: Ban, color: 'text-[#EB2227]', roles: [ADMIN, ADMINISTRATIVO, VETERINARIO] },
  ],
  [ESTADOS.EN_QUIROFANO]: [
    { id: 'realizado', label: "Finalizar cirugía ('Realizado')", icon: CheckCircle2, color: 'text-[#6EAE21]', roles: [ADMIN, VETERINARIO] },
    { id: 'cancelar', label: 'Cancelar (rechazo clínico)', icon: Ban, color: 'text-[#EB2227]', roles: [ADMIN, VETERINARIO] },
  ],
  [ESTADOS.AUSENTE]: [
    { id: 'reprogramar', label: 'Reprogramar (nuevo turno)', icon: CalendarPlus, color: 'text-[#1859A8]', roles: [ADMIN, ADMINISTRATIVO] },
  ],
  [ESTADOS.CANCELADO]: [
    { id: 'reprogramar', label: 'Reprogramar (nuevo turno)', icon: CalendarPlus, color: 'text-[#1859A8]', roles: [ADMIN, ADMINISTRATIVO] },
  ],
}

function accionesPara(turno, rol) {
  let lista = ACCIONES[turno.estado] ?? []
  if (turno.estado === ESTADOS.REALIZADO)
    // CU02.3: la historia clínica solo se carga una vez finalizada la cirugía
    lista = turno.tieneHistoria
      ? [{ id: 'ver', label: 'Ver Historia Clínica', icon: Eye, color: 'text-[#6EAE21]' }]
      : [{ id: 'historia', label: 'Cargar Historia Clínica', icon: ClipboardPen, color: 'text-[#1859A8]', roles: [VETERINARIO] }]
  return [
    ...lista.filter((a) => !a.roles || a.roles.includes(rol)),
    { id: 'historial', label: 'Ver historial de estados', icon: History, color: 'text-[#595959]' },
  ]
}

export default function RowActions({ turno, rol, onAction }) {
  const [pos, setPos] = useState(null)
  const btnRef = useRef(null)
  const menuRef = useRef(null)

  useEffect(() => {
    if (!pos) return
    const cerrar = (e) => {
      if (menuRef.current?.contains(e.target) || btnRef.current?.contains(e.target)) return
      setPos(null)
    }
    const cerrarSiempre = () => setPos(null)
    document.addEventListener('mousedown', cerrar)
    window.addEventListener('scroll', cerrarSiempre, true)
    window.addEventListener('resize', cerrarSiempre)
    return () => {
      document.removeEventListener('mousedown', cerrar)
      window.removeEventListener('scroll', cerrarSiempre, true)
      window.removeEventListener('resize', cerrarSiempre)
    }
  }, [pos])

  const toggle = () => {
    if (pos) return setPos(null)
    const r = btnRef.current.getBoundingClientRect()
    const alto = 56 + accionesPara(turno, rol).length * 40
    const abajo = r.bottom + alto < window.innerHeight
    setPos({ right: window.innerWidth - r.right, top: abajo ? r.bottom + 6 : r.top - alto - 6 })
  }

  return (
    <>
      <button
        ref={btnRef}
        onClick={toggle}
        className={`rounded-lg p-2 transition hover:bg-[#00AEEF]/10 hover:text-[#00AEEF] ${pos ? 'bg-[#00AEEF]/10 text-[#00AEEF]' : ''}`}
        aria-label={`Acciones del turno ${turno.numero}`}
      >
        <MoreVertical size={18} />
      </button>
      {pos &&
        createPortal(
          <div
            ref={menuRef}
            style={{ top: pos.top, right: pos.right }}
            className="fixed z-40 w-60 rounded-xl border border-slate-100 bg-white py-1.5 shadow-xl"
          >
            <p className="px-3 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-wider text-[#595959]/70">
              Turno N° {turno.numero}
            </p>
            {accionesPara(turno, rol).map(({ id, label, icon: Icon, color }) => (
              <button
                key={id}
                onClick={() => {
                  setPos(null)
                  onAction(id, turno)
                }}
                className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm text-[#595959] hover:bg-[#F8FAFC]"
              >
                <Icon size={16} className={color} />
                {label}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </>
  )
}
