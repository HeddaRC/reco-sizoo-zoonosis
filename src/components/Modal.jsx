import { useEffect } from 'react'
import { X } from 'lucide-react'

export default function Modal({ open, onClose, title, subtitle, icon: Icon, children, footer, size = 'max-w-2xl' }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      <div className="absolute inset-0 bg-[#1859A8]/40 backdrop-blur-sm" onClick={onClose} />
      <div className={`relative w-full ${size} max-h-[95vh] flex flex-col bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden`}>
        <header className="flex items-start justify-between gap-4 bg-[#1859A8] px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            {Icon && (
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/15">
                <Icon size={20} />
              </span>
            )}
            <div>
              <h2 className="text-lg font-semibold leading-tight">{title}</h2>
              {subtitle && <p className="text-sm text-white/75">{subtitle}</p>}
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-white/15" aria-label="Cerrar">
            <X size={20} />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && (
          <footer className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 border-t border-slate-100 bg-[#F8FAFC] px-6 py-4">
            {footer}
          </footer>
        )}
      </div>
    </div>
  )
}
