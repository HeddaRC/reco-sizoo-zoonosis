import { useEffect, useState } from 'react'
import { Loader2, Plus, ShieldAlert } from 'lucide-react'
import { api } from '../api'
import { ROLES } from '../data/constantes'
import { formatoFecha } from '../data/formulario'

// CU01.3: padrón de Perros Potencialmente Peligrosos. El alta la realiza la Jefatura (Administrador).
export default function PPPView({ usuario, version, onRegistrar }) {
  const [filas, setFilas] = useState(null)
  const [error, setError] = useState('')
  const puedeRegistrar = usuario.rol === ROLES.ADMIN

  useEffect(() => {
    let vigente = true
    api
      .listarPPP()
      .then((r) => vigente && setFilas(r))
      .catch((e) => vigente && setError(e.message))
    return () => {
      vigente = false
    }
  }, [version])

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-[#595959]">Gestión de Padrón</p>
          <h1 className="text-2xl font-bold text-[#1859A8] sm:text-3xl">Registro de PPP</h1>
          <p className="text-sm text-[#595959]">Perros Potencialmente Peligrosos empadronados con microchip</p>
        </div>
        {puedeRegistrar ? (
          <button
            onClick={onRegistrar}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00AEEF] px-5 py-3 font-semibold text-white shadow-lg shadow-[#00AEEF]/30 transition hover:brightness-105"
          >
            <Plus size={20} /> Registrar PPP
          </button>
        ) : (
          <p className="text-xs text-[#595959]/70">El alta de PPP la realiza la Jefatura de Zoonosis.</p>
        )}
      </div>

      {!filas && !error && (
        <p className="flex items-center gap-2 text-sm text-[#595959]/80">
          <Loader2 size={16} className="animate-spin" /> Cargando…
        </p>
      )}
      {error && <p className="text-sm text-[#EB2227]">{error}</p>}
      {filas?.length === 0 && (
        <div className="rounded-2xl bg-white p-10 text-center text-sm text-[#595959]/80 shadow-sm ring-1 ring-slate-100">
          <ShieldAlert size={28} className="mx-auto mb-2 text-[#595959]/40" />
          Todavía no hay perros empadronados como PPP.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {filas?.map((p) => (
          <article key={p.id} className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-100">
            <div className="flex h-40 gap-0.5 bg-slate-100">
              {p.fotos.map((f) => (
                <img key={f} src={f} alt={`Foto de ${p.mascota}`} className="h-full min-w-0 flex-1 object-cover" />
              ))}
            </div>
            <div className="space-y-2 p-4 text-sm text-[#595959]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-lg font-bold text-[#1859A8]">{p.mascota}</p>
                  <p className="text-xs">
                    {p.raza} · {p.sexo}
                  </p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${p.vacunaVigente ? 'bg-[#6EAE21]/15 text-[#4D7A17]' : 'bg-[#EB2227]/10 text-[#EB2227]'}`}>
                  {p.vacunaVigente ? 'Vacuna al día' : 'Vacuna vencida'}
                </span>
              </div>
              <p className="font-mono text-xs">Microchip {p.microchip}</p>
              <p>
                Tutor: <strong>{p.tutor.nombre}</strong> (DNI {p.tutor.dni})
                <span className="block text-xs text-[#595959]/80">{p.tutor.domicilio}</span>
              </p>
              <p className="text-xs text-[#595959]/80">
                Antirrábica: {formatoFecha(p.fechaVacuna)} · Alta: {formatoFecha(p.fechaAlta)} por {p.usuario}
              </p>
              {p.observaciones && <p className="text-xs italic">{p.observaciones}</p>}
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}
