import { useEffect, useState } from 'react'
import { FileSpreadsheet, FileText, Loader2 } from 'lucide-react'
import { api } from '../api'

// CU05.2 Exportar Reporte Epidemiológico (RF17): reporte estadístico consolidado (campañas de
// vacunación + denuncias) para elevar a Epidemiología provincial, en PDF o Excel.
export default function ReporteEpidemiologicoView() {
  const [reporte, setReporte] = useState(null)
  const [error, setError] = useState('')
  const [exportando, setExportando] = useState('')

  useEffect(() => {
    api
      .obtenerReporteConsolidado()
      .then(setReporte)
      .catch((e) => setError(e.message))
  }, [])

  const exportar = async (formato, fn) => {
    setExportando(formato)
    setError('')
    try {
      await fn()
    } catch (e) {
      setError(e.message)
    } finally {
      setExportando('')
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-[#595959]">Reportes y Estadísticas</p>
        <h1 className="text-2xl font-bold text-[#1859A8] sm:text-3xl">Exportar Reporte Epidemiológico</h1>
        <p className="mt-1 text-sm text-[#595959]/80">
          Consolida las campañas de vacunación y las denuncias recibidas en un informe oficial para remitir a Epidemiología provincial.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => exportar('excel', api.exportarReporteExcel)}
          disabled={!reporte || exportando}
          className="flex items-center gap-2 rounded-xl bg-[#1859A8] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#124785] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {exportando === 'excel' ? <Loader2 size={18} className="animate-spin" /> : <FileSpreadsheet size={18} />}
          Exportar a Excel
        </button>
        <button
          type="button"
          onClick={() => exportar('pdf', api.exportarReportePdf)}
          disabled={!reporte || exportando}
          className="flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-[#1859A8] shadow-sm ring-1 ring-slate-200 transition hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {exportando === 'pdf' ? <Loader2 size={18} className="animate-spin" /> : <FileText size={18} />}
          Exportar a PDF
        </button>
      </div>

      {error && <p className="text-sm text-[#EB2227]">{error}</p>}

      {!reporte && !error && (
        <div className="flex items-center gap-2 p-6 text-sm text-[#595959]/80">
          <Loader2 size={16} className="animate-spin" /> Calculando estadísticas…
        </div>
      )}

      {reporte && (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
            <p className="text-xs font-semibold uppercase text-[#595959]/70">Dosis aplicadas</p>
            <p className="mt-1 text-3xl font-bold text-[#1859A8]">{reporte.totalDosis}</p>
          </div>
          <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
            <p className="text-xs font-semibold uppercase text-[#595959]/70">Reclamos recibidos</p>
            <p className="mt-1 text-3xl font-bold text-[#1859A8]">{reporte.totalDenuncias}</p>
          </div>
          <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
            <p className="text-xs font-semibold uppercase text-[#595959]/70">Campañas registradas</p>
            <p className="mt-1 text-3xl font-bold text-[#1859A8]">{reporte.campanias.length}</p>
          </div>
        </div>
      )}

      {reporte && reporte.campanias.length > 0 && (
        <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-100">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F8FAFC] text-xs font-semibold uppercase text-[#595959]/70">
              <tr>
                <th className="px-4 py-3">Campaña</th>
                <th className="px-4 py-3">Especie</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3">Meta</th>
                <th className="px-4 py-3">Aplicadas</th>
                <th className="px-4 py-3">% Cumpl.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reporte.campanias.map((c) => (
                <tr key={c.nombre + c.fechaInicio}>
                  <td className="px-4 py-3 font-medium text-[#1859A8]">{c.nombre}</td>
                  <td className="px-4 py-3">{c.especie}</td>
                  <td className="px-4 py-3">{c.estado}</td>
                  <td className="px-4 py-3">{c.metaDosis}</td>
                  <td className="px-4 py-3">{c.dosisAplicadas}</td>
                  <td className="px-4 py-3">{c.metaDosis ? `${Math.round((c.dosisAplicadas / c.metaDosis) * 100)}%` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
