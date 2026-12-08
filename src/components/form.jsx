import { AlertCircle } from 'lucide-react'

// Piezas de formulario compartidas por las pantallas del Padrón (CU01)

export function Campo({ id, label, requerido = false, error, ayuda, children }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-[#595959]">
        {label} {requerido && <span className="text-[#EB2227]">*</span>}
      </label>
      {children}
      {error ? <p className="mt-1 text-xs text-[#EB2227]">{error}</p> : ayuda && <p className="mt-1 text-xs text-[#595959]/70">{ayuda}</p>}
    </div>
  )
}

export function Alerta({ children }) {
  return (
    <div role="alert" className="flex items-start gap-3 rounded-xl border border-[#EB2227]/30 bg-[#EB2227]/5 p-3 text-sm text-[#EB2227]">
      <AlertCircle size={18} className="mt-0.5 shrink-0" />
      <div>{children}</div>
    </div>
  )
}

export function BotonesModal({ onCancelar, onConfirmar, enviando, icono: Icono, texto }) {
  return (
    <>
      <button onClick={onCancelar} className="min-h-[48px] rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-[#595959] hover:bg-slate-50">
        Cancelar
      </button>
      <button
        onClick={onConfirmar}
        disabled={enviando}
        className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#00AEEF] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-[#00AEEF]/30 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
      >
        <Icono size={18} className={enviando ? 'animate-pulse' : ''} /> {texto}
      </button>
    </>
  )
}
