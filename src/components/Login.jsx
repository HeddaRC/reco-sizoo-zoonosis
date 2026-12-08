import { useState } from 'react'
import { AlertCircle, Loader2, Lock, LogIn, User } from 'lucide-react'
import { api } from '../api'
import Franja from './Franja'

const inputCls =
  'w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm text-[#595959] outline-none transition focus:border-[#00AEEF] focus:ring-2 focus:ring-[#00AEEF]/20'

// CU06.1 Iniciar Sesión
export default function Login({ onIngreso }) {
  const [usuario, setUsuario] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  const ingresar = async (e) => {
    e.preventDefault()
    if (!usuario.trim() || !password) return setError('Ingrese usuario y contraseña.')
    setEnviando(true)
    setError('')
    try {
      onIngreso(await api.login(usuario, password))
    } catch (err) {
      setError(err.message)
      setPassword('')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#1859A8] to-[#0b3a73] p-4">
      <div className="w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex flex-col items-center gap-3 bg-[#1859A8] px-6 py-7 text-white">
          <img src="/logo-muni.png" alt="Municipalidad de Colonia Caroya" className="h-14 w-auto object-contain" />
          <div className="text-center">
            <p className="text-xl font-bold">ReCo Sizoo</p>
            <p className="text-sm text-white/75">Área de Zoonosis · Acceso al sistema</p>
          </div>
        </div>

        <Franja />

        <form onSubmit={ingresar} className="space-y-4 px-6 py-6" noValidate>
          <div>
            <label htmlFor="usuario" className="mb-1.5 block text-sm font-medium text-[#595959]">
              Usuario
            </label>
            <div className="relative">
              <User size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#595959]/60" />
              <input
                id="usuario"
                autoComplete="username"
                value={usuario}
                onChange={(e) => setUsuario(e.target.value)}
                className={inputCls}
                autoFocus
              />
            </div>
          </div>
          <div>
            <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-[#595959]">
              Contraseña
            </label>
            <div className="relative">
              <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#595959]/60" />
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-xl border border-[#EB2227]/30 bg-[#EB2227]/5 p-3 text-sm text-[#EB2227]">
              <AlertCircle size={18} className="mt-0.5 shrink-0" />
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={enviando}
            className="min-h-[48px] flex w-full items-center justify-center gap-2 rounded-xl bg-[#00AEEF] py-3 text-sm font-semibold text-white shadow-md shadow-[#00AEEF]/30 transition hover:brightness-105 disabled:opacity-60"
          >
            {enviando ? <Loader2 size={18} className="animate-spin" /> : <LogIn size={18} />}
            Ingresar
          </button>
        </form>
        <div className="border-t border-slate-100 bg-[#F8FAFC] px-6 py-3 text-center text-xs text-[#595959]/70">
          <p>Municipalidad de Colonia Caroya</p>
          <a href="/reclamos" className="font-semibold text-[#1859A8] hover:underline">
            ¿Sos vecino/a y querés hacer un reclamo? Hacé clic acá
          </a>
        </div>
      </div>
    </div>
  )
}
