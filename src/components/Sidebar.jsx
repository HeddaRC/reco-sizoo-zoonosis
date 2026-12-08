import { useState } from 'react'
import { ChevronDown, Home, Lock, X } from 'lucide-react'
import { MENU } from '../data/constantes'

// Menú principal: un grupo por paquete del Diagrama de Árbol de Casos de Uso
export default function Sidebar({ actual, rol, onNavigate, open, onClose }) {
  // Al iniciar sesión todos los grupos arrancan cerrados; solo queda abierto el de la pantalla actual
  const [abiertos, setAbiertos] = useState([])
  const grupoActual = MENU.find((g) => g.items.some((i) => i.cu === actual))?.cu

  const alternar = (cu) => setAbiertos((prev) => (prev.includes(cu) ? prev.filter((x) => x !== cu) : [...prev, cu]))

  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-[#1859A8]/30 lg:hidden" onClick={onClose} />}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-72 shrink-0 flex flex-col bg-[#1859A8] text-white transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between bg-[#1859A8] px-5 py-5 border-b border-white/15">
          <img src="/logo-muni.png" alt="Colonia Caroya" className="h-12 w-auto max-w-[180px] object-contain" />
          <button onClick={onClose} className="lg:hidden rounded p-1 hover:bg-white/15" aria-label="Cerrar menú">
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          <button
            onClick={() => onNavigate({ cu: 'inicio', vista: 'inicio' })}
            className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
              actual === 'inicio' ? 'bg-[#00AEEF] text-white shadow' : 'text-white/90 hover:bg-white/10'
            }`}
          >
            <Home size={18} /> Inicio
          </button>

          {MENU.map(({ cu, titulo, icon: Icon, items }) => {
            const abierto = abiertos.includes(cu) || cu === grupoActual
            return (
              <div key={cu}>
                <button
                  onClick={() => alternar(cu)}
                  aria-expanded={abierto}
                  className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-white/90 hover:bg-white/10"
                >
                  <Icon size={18} className="shrink-0" />
                  <span className="flex-1">{titulo}</span>
                  <ChevronDown size={16} className={`shrink-0 transition ${abierto ? 'rotate-180' : ''}`} />
                </button>
                {abierto && (
                  <ul className="ml-5 mt-0.5 mb-1 space-y-0.5 border-l border-white/15 pl-2">
                    {items.map((item) => {
                      const sinPermiso = item.roles && !item.roles.includes(rol)
                      const activo = actual === item.cu
                      return (
                        <li key={item.cu}>
                          <button
                            onClick={() => !sinPermiso && onNavigate(item)}
                            disabled={sinPermiso}
                            title={sinPermiso ? `No disponible para el rol ${rol}` : undefined}
                            className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] transition ${
                              activo
                                ? 'bg-[#00AEEF] font-semibold text-white shadow'
                                : sinPermiso
                                  ? 'cursor-not-allowed text-white/35'
                                  : 'text-white/80 hover:bg-white/10'
                            }`}
                          >
                            <span className="flex-1">{item.label}</span>
                            {sinPermiso && <Lock size={12} className="shrink-0" />}
                            {!item.vista && (
                              <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-white/60">
                                Próx.
                              </span>
                            )}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            )
          })}
        </nav>

        <div className="m-3 rounded-xl bg-white/10 p-4 text-xs text-white/80">
          <p className="font-semibold text-white">ReCo Sizoo · Área de Zoonosis</p>
          <p>Municipalidad de Colonia Caroya</p>
        </div>
      </aside>
    </>
  )
}
