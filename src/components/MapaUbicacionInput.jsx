import { useEffect, useRef } from 'react'
import * as L from 'leaflet'
import 'leaflet/dist/leaflet.css'

const CENTRO_COLONIA_CAROYA = [-31.0220578, -64.0617445]

// Mini mapa para marcar con un clic la ubicación de una campaña (RF16: así entra también al Mapa
// de Calor Territorial junto con las denuncias georreferenciadas).
export default function MapaUbicacionInput({ valor, onCambiar }) {
  const contenedorRef = useRef(null)
  const mapaRef = useRef(null)
  const marcadorRef = useRef(null)
  const onCambiarRef = useRef(onCambiar)
  useEffect(() => {
    onCambiarRef.current = onCambiar
  }, [onCambiar])

  useEffect(() => {
    if (!contenedorRef.current || mapaRef.current) return
    const mapa = L.map(contenedorRef.current, {
      center: valor ? [valor.lat, valor.lng] : CENTRO_COLONIA_CAROYA,
      zoom: valor ? 15 : 13,
    })
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(mapa)
    mapa.on('click', (e) => onCambiarRef.current({ lat: e.latlng.lat, lng: e.latlng.lng }))
    mapaRef.current = mapa
    return () => {
      mapa.remove()
      mapaRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const mapa = mapaRef.current
    if (!mapa) return
    if (marcadorRef.current) {
      marcadorRef.current.remove()
      marcadorRef.current = null
    }
    if (valor) marcadorRef.current = L.marker([valor.lat, valor.lng]).addTo(mapa)
  }, [valor])

  return <div ref={contenedorRef} className="h-48 w-full rounded-xl" />
}
