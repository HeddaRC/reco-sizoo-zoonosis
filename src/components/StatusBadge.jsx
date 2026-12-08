import { ESTADOS } from '../data/constantes'

const ESTILOS = {
  [ESTADOS.SOLICITADO]: 'bg-slate-200 text-[#3f3f3f]',
  [ESTADOS.PROGRAMADO]: 'bg-[#FBC02D] text-[#3f3f3f]',
  [ESTADOS.EN_QUIROFANO]: 'bg-[#00AEEF] text-white',
  [ESTADOS.REALIZADO]: 'bg-[#6EAE21] text-white',
  [ESTADOS.AUSENTE]: 'bg-[#EB2227] text-white',
  [ESTADOS.CANCELADO]: 'bg-[#EB2227] text-white',
}

export default function StatusBadge({ estado }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap ${ESTILOS[estado] ?? 'bg-slate-200'}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {estado}
    </span>
  )
}
