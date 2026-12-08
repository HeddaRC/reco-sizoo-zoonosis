// Estilos, validaciones y formatos compartidos por los formularios del Padrón (CU01)

export const inputCls =
  'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-[#595959] outline-none transition focus:border-[#00AEEF] focus:ring-2 focus:ring-[#00AEEF]/20 disabled:cursor-not-allowed disabled:bg-[#F8FAFC] disabled:text-[#595959]/60'

export const conError = (error) => (error ? 'border-[#EB2227] focus:border-[#EB2227] focus:ring-[#EB2227]/20' : '')

export const RE_NOMBRE = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' .-]+$/

export const formatoFecha = (iso) => iso?.slice(0, 10).split('-').reverse().join('/')

export const edadTexto = (meses) => (meses < 12 ? `${meses} meses` : `${Math.floor(meses / 12)} año${meses >= 24 ? 's' : ''}`)
