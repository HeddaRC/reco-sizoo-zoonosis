import { useEffect, useState } from 'react'
import { Loader2, RefreshCw, Syringe, Wifi, WifiOff } from 'lucide-react'
import { api } from '../api'
import { leerPendientes } from '../data/colaOffline'

// CU03.3 Sincronizar Datos Locales: reenvía al servidor lo cargado en CU03.2 mientras el
// dispositivo estuvo sin conexión. Cada ítem es idempotente (idLocal), así un reintento no duplica.
// RF10: la sincronización ya se dispara sola al recuperar la conexión (ver App.jsx); esta vista
// sirve para ver el estado de la cola y, si se quiere, forzar un reintento manual.
export default function SincronizarView({ version, onSincronizar }) {
  const [campanias, setCampanias] = useState(null)
  const [online, setOnline] = useState(navigator.onLine)
  const [sincronizando, setSincronizando] = useState(false)
  const [resultados, setResultados] = useState(null)
  // Se recalcula en cada render (en vez de copiarse a un estado) para reflejar siempre lo que
  // realmente hay en localStorage, incluida la limpieza que hace sincronizar() tras cada envío.
  const pendientes = leerPendientes()

  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])

  useEffect(() => {
    api
      .listarCampanias()
      .then(setCampanias)
      .catch(() => setCampanias([]))
  }, [version])

  const nombreCampania = (id) => campanias?.find((c) => c.id === id)?.nombre ?? `Campaña #${id}`

  const sincronizar = async () => {
    setSincronizando(true)
    setResultados(null)
    const actuales = leerPendientes()
    const obtenidos = await onSincronizar(actuales)
    setResultados(Object.fromEntries(obtenidos.map((r) => [r.idLocal, r])))
    setSincronizando(false)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-[#595959]">Gestión de Campañas</p>
          <h1 className="text-2xl font-bold text-[#1859A8] sm:text-3xl">Sincronizar Datos Locales</h1>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
            online ? 'bg-[#6EAE21]/15 text-[#4D7A17]' : 'bg-[#FBC02D]/20 text-[#92600a]'
          }`}
        >
          {online ? <Wifi size={14} /> : <WifiOff size={14} />}
          {online ? 'Con conexión' : 'Sin conexión · modo offline'}
        </span>
      </div>

      <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-[#595959]">
            {pendientes.length === 0
              ? 'No hay registros pendientes de sincronizar.'
              : `${pendientes.length} registro${pendientes.length === 1 ? '' : 's'} guardados en este dispositivo, pendientes de enviar al servidor.`}
          </p>
          <button
            onClick={sincronizar}
            disabled={!online || sincronizando || pendientes.length === 0}
            className="min-h-[48px] inline-flex items-center gap-2 rounded-xl bg-[#00AEEF] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-[#00AEEF]/30 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {sincronizando ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
            Forzar sincronización
          </button>
        </div>
        {online && pendientes.length > 0 && (
          <p className="mt-3 text-xs text-[#595959]/70">La sincronización automática ya está en curso; usá este botón solo si querés forzar un reintento inmediato.</p>
        )}
        {!online && pendientes.length > 0 && <p className="mt-3 text-xs text-[#92600a]">Apenas vuelva la conexión, estos registros se sincronizan solos.</p>}
      </section>

      {pendientes.length > 0 && (
        <section className="space-y-2">
          {pendientes.map((p) => {
            const resultado = resultados?.[p.idLocal]
            return (
              <div key={p.idLocal} className="flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 text-sm shadow-sm ring-1 ring-slate-100">
                <div className="min-w-0">
                  <p className="font-semibold">{p.animalNombre}</p>
                  <p className="truncate text-xs text-[#595959]/80">
                    {p.vacuna} · {nombreCampania(p.idCampania)} · {p.fechaHora}
                  </p>
                  {resultado && !resultado.ok && <p className="mt-1 text-xs font-semibold text-[#EB2227]">{resultado.error}</p>}
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    !resultado ? 'bg-[#FBC02D]/20 text-[#92600a]' : resultado.ok ? 'bg-[#6EAE21]/15 text-[#4D7A17]' : 'bg-[#EB2227]/10 text-[#EB2227]'
                  }`}
                >
                  {!resultado ? 'Pendiente' : resultado.ok ? 'Sincronizado' : 'Error'}
                </span>
              </div>
            )
          })}
        </section>
      )}

      {pendientes.length === 0 && (
        <div className="flex flex-col items-center gap-2 rounded-2xl bg-white p-10 text-center text-sm text-[#595959]/80 shadow-sm ring-1 ring-slate-100">
          <Syringe size={24} className="text-[#595959]/40" />
          Todo al día: no hay vacunaciones pendientes de sincronizar.
        </div>
      )}
    </div>
  )
}
