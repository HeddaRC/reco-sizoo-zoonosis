import { useEffect, useState } from 'react'
import { AlertTriangle, Cat, ClipboardList, Dog, Loader2, Scissors, Syringe } from 'lucide-react'
import Modal from './Modal'
import { api } from '../api'
import { formatoFecha } from '../data/formulario'

// RF04: historial completo del animal. Una mascota puede acumular varias intervenciones a lo
// largo del tiempo; cada una queda como una Evolución Posoperatoria dentro de su Historia Clínica.
export default function HistorialClinicoModal({ mascota, onClose }) {
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')
  const Icon = mascota.especie === 'Felino' ? Cat : Dog

  useEffect(() => {
    api
      .historialMascota(mascota.id)
      .then(setDatos)
      .catch((e) => setError(e.message))
  }, [mascota.id])

  return (
    <Modal
      open
      onClose={onClose}
      size="max-w-2xl"
      title={`Historial Clínico · ${mascota.nombre}`}
      subtitle={mascota.microchip ? `Microchip ${mascota.microchip}` : 'Sin microchip registrado'}
      icon={ClipboardList}
      footer={
        <button onClick={onClose} className="rounded-xl bg-[#1859A8] px-5 py-2.5 text-sm font-semibold text-white">
          Cerrar
        </button>
      }
    >
      {error && <p className="text-sm text-[#EB2227]">{error}</p>}
      {!datos && !error && (
        <p className="flex items-center gap-2 text-sm text-[#595959]/80">
          <Loader2 size={16} className="animate-spin" /> Cargando historial…
        </p>
      )}

      {datos && (
        <div className="space-y-5">
          <div className="flex items-center gap-3 rounded-xl bg-[#F8FAFC] px-4 py-3 ring-1 ring-slate-100">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-[#00AEEF]/10 text-[#00AEEF]">
              <Icon size={18} />
            </span>
            <div className="text-sm text-[#595959]">
              <p className="font-semibold text-[#1859A8]">
                {mascota.especie} · {mascota.sexo} · {mascota.peso} kg
              </p>
              <p className="text-xs text-[#595959]/80">
                {datos.fechaCreacionHistoria
                  ? `Historia clínica abierta el ${formatoFecha(datos.fechaCreacionHistoria)}`
                  : 'Todavía no tiene una historia clínica abierta (se crea con la primera cirugía realizada).'}
              </p>
            </div>
          </div>

          {/* RF08/RF09 (Gestión de Campañas): cuando se incorpore el módulo de vacunación, sus
              registros deberían listarse acá también, intercalados cronológicamente con las cirugías. */}
          <div className="flex items-start gap-2 rounded-xl border border-[#FBC02D]/50 bg-[#FBC02D]/10 px-3 py-2.5 text-xs text-[#595959]">
            <Syringe size={16} className="mt-0.5 shrink-0 text-[#595959]/70" />
            <p>
              Este historial todavía solo incluye intervenciones quirúrgicas. Las vacunaciones se sumarán acá cuando se incorpore el módulo de
              Gestión de Campañas (CU03).
            </p>
          </div>

          {datos.evoluciones.length === 0 ? (
            <p className="rounded-xl bg-[#F8FAFC] p-6 text-center text-sm text-[#595959]/80 ring-1 ring-slate-100">
              {mascota.nombre} todavía no tiene intervenciones registradas.
            </p>
          ) : (
            <ol className="relative space-y-5 border-l-2 border-slate-100 pl-5">
              {datos.evoluciones.map((e) => (
                <li key={e.numeroTurno} className="relative">
                  <span className="absolute -left-[27px] top-1.5 grid h-5 w-5 place-items-center rounded-full border-2 border-white bg-[#00AEEF] text-white">
                    <Scissors size={10} />
                  </span>
                  <div className="rounded-xl bg-[#F8FAFC] p-3.5 ring-1 ring-slate-100">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold text-[#1859A8]">
                        {e.tipoIntervencion} <span className="font-mono text-xs text-[#595959]/70">· Turno N° {e.numeroTurno}</span>
                      </p>
                      <span className="font-mono text-xs text-[#595959]/70">{formatoFecha(e.fecha)}</span>
                    </div>
                    <p className="mt-1 text-sm text-[#595959]">
                      {e.sede} · {e.veterinario}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#595959]">
                      {e.diagnostico && <span className="rounded-full bg-white px-2.5 py-0.5 ring-1 ring-slate-200">Diagnóstico: {e.diagnostico}</span>}
                      <span className="rounded-full bg-white px-2.5 py-0.5 ring-1 ring-slate-200">Peso: {e.pesoActual} kg</span>
                      {e.huboComplicaciones && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#EB2227]/10 px-2.5 py-0.5 font-semibold text-[#EB2227]">
                          <AlertTriangle size={12} /> Con complicaciones
                        </span>
                      )}
                    </div>
                    {e.insumos.length > 0 && (
                      <p className="mt-2 text-xs text-[#595959]/80">Insumos: {e.insumos.join(', ')}</p>
                    )}
                    {e.observaciones && <p className="mt-2 text-sm text-[#595959]">{e.observaciones}</p>}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </Modal>
  )
}
