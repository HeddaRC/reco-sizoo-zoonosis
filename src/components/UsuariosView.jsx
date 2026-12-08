import { useEffect, useMemo, useState } from 'react'
import { Loader2, Pencil, UserCog } from 'lucide-react'
import { api } from '../api'
import Paginador from './Paginador'
import { usePaginacion } from '../data/usePaginacion'

const COLOR_ROL = {
  Administrador: 'bg-[#1859A8]/10 text-[#1859A8]',
  Administrativo: 'bg-[#00AEEF]/10 text-[#0277bd]',
  Veterinario: 'bg-[#6EAE21]/15 text-[#4D7A17]',
  Inspector: 'bg-[#FBC02D]/20 text-[#92600a]',
}

// CU06.2: alta, edición de rol/matrícula, activación/desactivación y restablecimiento de contraseña
export default function UsuariosView({ usuarioActual, version, onNuevo, onEditar }) {
  const [filas, setFilas] = useState(null)
  const [error, setError] = useState('')
  const [busqueda, setBusqueda] = useState('')

  useEffect(() => {
    api
      .listarUsuarios()
      .then((r) => {
        setFilas(r)
        setError('')
      })
      .catch((e) => {
        setError(e.message)
        setFilas([])
      })
  }, [version])

  const visibles = useMemo(() => {
    if (!filas) return filas
    const q = busqueda.trim().toLowerCase()
    if (!q) return filas
    return filas.filter((u) => u.usuario.includes(q) || u.nombre.toLowerCase().includes(q))
  }, [filas, busqueda])
  const pag = usePaginacion(visibles)

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-[#595959]">Seguridad y Administración</p>
          <h1 className="text-2xl font-bold text-[#1859A8] sm:text-3xl">Usuarios y Roles</h1>
        </div>
        <button
          onClick={onNuevo}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00AEEF] px-5 py-3 font-semibold text-white shadow-lg shadow-[#00AEEF]/30 transition hover:brightness-105"
        >
          <UserCog size={20} /> Nuevo Usuario
        </button>
      </div>

      <section className="rounded-2xl bg-white shadow-sm ring-1 ring-slate-100">
        <div className="border-b border-slate-100 p-4">
          <label className="relative block sm:w-80">
            <input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por usuario o nombre…"
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-[#595959] outline-none focus:border-[#00AEEF] focus:ring-2 focus:ring-[#00AEEF]/20"
            />
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm text-[#595959]">
            <thead>
              <tr className="bg-[#1859A8]/5 text-left text-xs uppercase tracking-wider text-[#1859A8]">
                <th className="px-4 py-3 font-semibold">Usuario</th>
                <th className="px-4 py-3 font-semibold">Nombre</th>
                <th className="px-4 py-3 font-semibold">Rol</th>
                <th className="px-4 py-3 font-semibold">Matrícula</th>
                <th className="px-4 py-3 font-semibold">Estado</th>
                <th className="px-4 py-3 text-right font-semibold">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pag.visibles?.map((u) => (
                <tr key={u.id} className={`hover:bg-[#F8FAFC] ${u.activo ? '' : 'opacity-50'}`}>
                  <td className="px-4 py-3 font-mono font-medium">{u.usuario}</td>
                  <td className="px-4 py-3 font-medium">
                    {u.nombre}
                    {u.id === usuarioActual.id && (
                      <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-[#595959]">Vos</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${COLOR_ROL[u.rol] ?? 'bg-slate-100'}`}>{u.rol}</span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{u.matricula ?? '—'}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        u.activo ? 'bg-[#6EAE21]/15 text-[#4D7A17]' : 'bg-[#EB2227]/10 text-[#EB2227]'
                      }`}
                    >
                      {u.activo ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end">
                      <button
                        onClick={() => onEditar(u)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-[#595959] hover:bg-[#F8FAFC]"
                      >
                        <Pencil size={14} /> Editar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!filas && !error && (
            <p className="flex items-center justify-center gap-2 p-8 text-sm text-[#595959]/80">
              <Loader2 size={16} className="animate-spin" /> Cargando…
            </p>
          )}
          {visibles?.length === 0 && <p className="p-8 text-center text-sm text-[#595959]/80">No hay usuarios que coincidan con la búsqueda.</p>}
          {error && <p className="p-6 text-center text-sm text-[#EB2227]">{error}</p>}
        </div>
        <Paginador {...pag} />
      </section>
    </div>
  )
}
