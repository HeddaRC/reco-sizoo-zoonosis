import { useState } from 'react'
import { Ban, Loader2 } from 'lucide-react'
import Modal from './Modal'

const MOTIVOS = ['Pedido del tutor', 'Rechazo clínico (no apto)', 'Animal en celo / preñez', 'Ayuno no cumplido']

// CU02.2 flujo A3: la cancelación exige registrar el motivo
export default function CancelarModal({ turno, onClose, onConfirm }) {
  const [motivo, setMotivo] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  const confirmar = async () => {
    if (!motivo.trim()) return setError('Indique el motivo de la cancelación.')
    setEnviando(true)
    try {
      await onConfirm(motivo.trim())
    } catch (e) {
      setError(e.message)
      setEnviando(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="max-w-md"
      title={`Cancelar turno N° ${turno.numero}`}
      subtitle={`${turno.mascota.nombre} · ${turno.tutor.nombre}`}
      icon={Ban}
      footer={
        <>
          <button onClick={onClose} className="min-h-[48px] rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-[#595959] hover:bg-slate-50">
            Volver
          </button>
          <button
            onClick={confirmar}
            disabled={enviando}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#EB2227] px-5 py-2.5 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50"
          >
            {enviando ? <Loader2 size={16} className="animate-spin" /> : <Ban size={16} />} Confirmar cancelación
          </button>
        </>
      }
    >
      <label htmlFor="motivo" className="mb-1.5 block text-sm font-medium text-[#595959]">
        Motivo <span className="text-[#EB2227]">*</span>
      </label>
      <textarea
        id="motivo"
        rows={3}
        maxLength={200}
        value={motivo}
        onChange={(e) => {
          setMotivo(e.target.value)
          setError('')
        }}
        className={`w-full resize-none rounded-xl border bg-white px-3 py-2.5 text-sm text-[#595959] outline-none focus:ring-2 ${
          error ? 'border-[#EB2227] focus:ring-[#EB2227]/20' : 'border-slate-200 focus:border-[#00AEEF] focus:ring-[#00AEEF]/20'
        }`}
        autoFocus
      />
      <div className="mt-2 flex flex-wrap gap-2">
        {MOTIVOS.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              setMotivo(m)
              setError('')
            }}
            className="rounded-full border border-slate-200 px-3 py-1 text-xs text-[#595959] hover:border-[#00AEEF] hover:text-[#00AEEF]"
          >
            {m}
          </button>
        ))}
      </div>
      {error && <p className="mt-2 text-sm text-[#EB2227]">{error}</p>}
      <p className="mt-4 text-xs text-[#595959]/70">El cupo del turno se libera en la agenda para poder reprogramar.</p>
    </Modal>
  )
}
