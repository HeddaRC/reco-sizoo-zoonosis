import { useEffect, useState } from 'react'
import { History, Loader2 } from 'lucide-react'
import Modal from './Modal'
import StatusBadge from './StatusBadge'
import { api } from '../api'

// Postcondición de CU02.2: cada cambio de estado queda en HistorialEstado
export default function HistorialEstadosModal({ turno, onClose }) {
  const [filas, setFilas] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .historialEstados(turno.numero)
      .then(setFilas)
      .catch((e) => setError(e.message))
  }, [turno.numero])

  return (
    <Modal
      open
      onClose={onClose}
      size="max-w-lg"
      title={`Historial de estados · Turno N° ${turno.numero}`}
      subtitle={`${turno.mascota.nombre} · ${turno.sede}`}
      icon={History}
    >
      {error && <p className="text-sm text-[#EB2227]">{error}</p>}
      {!filas && !error && (
        <p className="flex items-center gap-2 text-sm text-[#595959]/80">
          <Loader2 size={16} className="animate-spin" /> Cargando…
        </p>
      )}
      <ol className="relative space-y-4 border-l-2 border-slate-100 pl-5">
        {filas?.map((f, i) => (
          <li key={i} className="relative">
            <span className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full border-2 border-white bg-[#00AEEF]" />
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge estado={f.estadoNuevo} />
              <span className="font-mono text-xs text-[#595959]/70">{f.fechaHora}</span>
            </div>
            <p className="mt-1 text-sm text-[#595959]">
              {f.estadoAnterior ? `Desde "${f.estadoAnterior}"` : 'Alta del turno'} · por <strong>{f.usuario}</strong>
            </p>
            {f.motivo && <p className="text-sm text-[#595959]/80">Motivo: {f.motivo}</p>}
          </li>
        ))}
      </ol>
    </Modal>
  )
}
