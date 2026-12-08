import { KeyRound, LogOut } from 'lucide-react'

// CU06.1: datos de la sesión iniciada
export default function SesionView({ usuario, onLogout }) {
  const filas = [
    ['Usuario', usuario.usuario],
    ['Nombre', usuario.nombre],
    ['Rol', usuario.rol],
    ...(usuario.matricula ? [['Matrícula', usuario.matricula]] : []),
  ]
  return (
    <div className="mx-auto max-w-lg rounded-2xl bg-white shadow-sm ring-1 ring-slate-100">
      <div className="flex items-center gap-3 border-b border-slate-100 p-5">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#00AEEF]/10 text-[#00AEEF]">
          <KeyRound size={20} />
        </span>
        <h1 className="text-xl font-bold text-[#1859A8]">Sesión iniciada</h1>
      </div>
      <dl className="divide-y divide-slate-100 px-5 text-sm">
        {filas.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 py-3">
            <dt className="text-[#595959]/80">{k}</dt>
            <dd className="font-semibold text-[#595959]">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="border-t border-slate-100 p-5">
        <button
          onClick={onLogout}
          className="inline-flex items-center gap-2 rounded-xl border border-[#EB2227]/40 px-4 py-2.5 text-sm font-semibold text-[#EB2227] hover:bg-[#EB2227]/5"
        >
          <LogOut size={16} /> Cerrar sesión
        </button>
      </div>
    </div>
  )
}
