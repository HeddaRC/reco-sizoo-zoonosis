import { useEffect, useMemo, useRef, useState } from 'react'
import * as L from 'leaflet'
import { HeatLayer } from 'leaflet.heat'
import 'leaflet/dist/leaflet.css'
import { Flame, Loader2, MapPinOff, Syringe } from 'lucide-react'
import { api } from '../api'

const CENTRO_COLONIA_CAROYA = [-31.0220578, -64.0617445]
const MOTIVOS = ['Maltrato animal', 'Perros sueltos en la vía pública', 'Otro']
const escaparHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const ICONO_CAMPANIA = L.divIcon({
  html: '<span style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:#6EAE21;color:#fff;box-shadow:0 1px 4px rgba(0,0,0,.35)"><svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m18 2 4 4"/><path d="m17 7 3-3"/><path d="M19 9 8.7 19.3c-1 1-2.5 1-3.4 0l-.6-.6c-1-1-1-2.5 0-3.4L15 5"/><path d="m9 11 4 4"/><path d="m5 19-3 3"/><path d="m14 4 6 6"/></svg></span>',
  className: '',
  iconSize: [28, 28],
  iconAnchor: [14, 14],
})

// CU05.1 Generar Mapa de Calor Territorial (RF16): densidad de denuncias georreferenciadas (solo
// entran los reclamos con coordenadas, Portal Web) más las zonas de campañas de vacunación que
// cargaron ubicación, para que la Jefatura vea ambos tipos de intervención territorial.
export default function MapaCalorView({ version }) {
  const contenedorRef = useRef(null)
  const mapaRef = useRef(null)
  const capaCalorRef = useRef(null)
  const capaCampaniasRef = useRef(null)
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')
  const [motivoFiltro, setMotivoFiltro] = useState('')
  const [verCampanias, setVerCampanias] = useState(true)

  useEffect(() => {
    api
      .obtenerMapaCalor()
      .then(setDatos)
      .catch((e) => setError(e.message))
  }, [version])

  const puntos = datos?.denuncias ?? null
  const campanias = useMemo(() => datos?.campanias ?? [], [datos])

  useEffect(() => {
    if (!contenedorRef.current || mapaRef.current) return
    const mapa = L.map(contenedorRef.current, { center: CENTRO_COLONIA_CAROYA, zoom: 14 })
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(mapa)
    mapaRef.current = mapa
    return () => {
      mapa.remove()
      mapaRef.current = null
    }
  }, [])

  useEffect(() => {
    const mapa = mapaRef.current
    if (!mapa || !puntos) return
    if (capaCalorRef.current) {
      mapa.removeLayer(capaCalorRef.current)
      capaCalorRef.current = null
    }
    const visibles = motivoFiltro ? puntos.filter((p) => p.motivo === motivoFiltro) : puntos
    const capa = new HeatLayer(
      visibles.map((p) => [p.lat, p.lng, 0.8]),
      { radius: 32, blur: 24, maxZoom: 17 },
    )
    capa.addTo(mapa)
    capaCalorRef.current = capa
  }, [puntos, motivoFiltro])

  useEffect(() => {
    const mapa = mapaRef.current
    if (!mapa) return
    if (capaCampaniasRef.current) {
      mapa.removeLayer(capaCampaniasRef.current)
      capaCampaniasRef.current = null
    }
    if (!verCampanias) return
    const capa = L.layerGroup(
      campanias.map((c) =>
        L.marker([c.lat, c.lng], { icon: ICONO_CAMPANIA }).bindPopup(
          `<strong>${escaparHtml(c.nombre)}</strong><br>${escaparHtml(c.especie)} · ${escaparHtml(c.estado)}<br>${c.dosisAplicadas}/${c.metaDosis} dosis aplicadas`,
        ),
      ),
    )
    capa.addTo(mapa)
    capaCampaniasRef.current = capa
  }, [campanias, verCampanias])

  const visibles = motivoFiltro ? puntos?.filter((p) => p.motivo === motivoFiltro) : puntos
  const porMotivo = MOTIVOS.map((m) => ({ motivo: m, cantidad: puntos?.filter((p) => p.motivo === m).length ?? 0 }))
  const sinDatos = datos && puntos.length === 0 && campanias.length === 0

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-[#595959]">Reportes y Estadísticas</p>
        <h1 className="text-2xl font-bold text-[#1859A8] sm:text-3xl">Mapa de Calor Territorial</h1>
      </div>

      {sinDatos ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl bg-white p-10 text-center text-sm text-[#595959]/80 shadow-sm ring-1 ring-slate-100">
          <MapPinOff size={24} className="text-[#595959]/40" />
          Todavía no hay denuncias ni campañas con ubicación cargada. Las denuncias que llegan por el Portal Web (CU04.1) se geolocalizan solas; a una campaña se le puede marcar la zona al crearla o editarla.
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#1859A8] shadow-sm ring-1 ring-slate-100">
              <Flame size={16} /> {visibles?.length ?? '…'} reclamo{visibles?.length === 1 ? '' : 's'} en el mapa
            </div>
            <select
              value={motivoFiltro}
              onChange={(e) => setMotivoFiltro(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#595959] outline-none focus:border-[#00AEEF] focus:ring-2 focus:ring-[#00AEEF]/20"
            >
              <option value="">Todos los motivos</option>
              {MOTIVOS.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
            <label className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm text-[#595959] shadow-sm ring-1 ring-slate-100">
              <input type="checkbox" checked={verCampanias} onChange={(e) => setVerCampanias(e.target.checked)} className="h-4 w-4 accent-[#6EAE21]" />
              <Syringe size={15} className="text-[#6EAE21]" /> Campañas ({campanias.length})
            </label>
            <div className="flex flex-wrap gap-2 text-xs text-[#595959]/80">
              {porMotivo.map(({ motivo, cantidad }) => (
                <span key={motivo} className="rounded-full bg-[#F8FAFC] px-2.5 py-1 ring-1 ring-slate-100">
                  {motivo}: <span className="font-semibold">{cantidad}</span>
                </span>
              ))}
            </div>
          </div>

          <div className="relative h-[520px] overflow-hidden rounded-2xl shadow-sm ring-1 ring-slate-100">
            <div ref={contenedorRef} className="h-full w-full" />
            {!datos && !error && (
              <div className="absolute inset-0 z-[1000] flex items-center justify-center gap-2 bg-white/80 text-sm text-[#595959]/80">
                <Loader2 size={16} className="animate-spin" /> Cargando…
              </div>
            )}
          </div>
        </>
      )}
      {error && <p className="p-4 text-center text-sm text-[#EB2227]">{error}</p>}
    </div>
  )
}
