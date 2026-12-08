import { Construction } from 'lucide-react'

// Casos de uso de otros paquetes: forman parte del menú pero se desarrollan en próximos incrementos
export default function Proximamente({ item, onVolver }) {
  return (
    <div className="mx-auto max-w-lg rounded-2xl bg-white p-8 text-center shadow-sm ring-1 ring-slate-100">
      <span className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-[#FBC02D]/15 text-[#c79200]">
        <Construction size={28} />
      </span>
      <p className="text-xs text-[#595959]/70">{item.grupo.titulo}</p>
      <h1 className="mt-1 text-xl font-bold text-[#1859A8]">{item.label}</h1>
      <p className="mt-3 text-sm text-[#595959]">
        Este caso de uso está contemplado en el modelo del sistema y se desarrollará en un próximo incremento. El incremento actual
        implementa los paquetes <strong>Gestión de Padrón</strong> y <strong>Gestión Clínica</strong>.
      </p>
      <button onClick={onVolver} className="mt-6 rounded-xl bg-[#1859A8] px-5 py-2.5 text-sm font-semibold text-white hover:brightness-110">
        Volver al inicio
      </button>
    </div>
  )
}
