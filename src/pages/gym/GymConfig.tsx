import { useEffect, useState } from 'react'
import { ExternalLink, Printer } from 'lucide-react'
import { Link } from 'react-router-dom'
import * as api from '../../lib/api'
import type { Branch, GymSettings } from '../../lib/api'
import { ErrorBox, Loading, useLoad } from '../../components/ui'
import { QrCode, QrPoster } from '../../components/QrCode'
import { qrUrl } from '../../lib/qr'
import SearchBox, { matches } from '../../components/SearchBox'

/** Configuración: los códigos QR de todas las sedes. Modelo "solo rutinas". */
export default function GymConfig({ gym }: { gym: GymSettings; onChange: (g: GymSettings) => void }) {
  return (
    <div className="flex flex-col gap-6">
      <QrList gymName={gym.name} />
    </div>
  )
}

/** Un código QR por sede. Modelo "solo rutinas": sin plan. */
function QrList({ gymName }: { gymName: string }) {
  const { data, error, loading, reload } = useLoad(api.branches, [])
  const [printing, setPrinting] = useState<Branch | null>(null)

  useEffect(() => {
    if (!printing) return
    void api.qrPrinted(printing.id).then(reload).catch(() => undefined)
    // Espera a que el cartel se pinte antes de abrir la impresión.
    const t = setTimeout(() => {
      window.print()
      setPrinting(null)
    }, 250)
    return () => clearTimeout(t)
  }, [printing])

  const [q, setQ] = useState('')
  const every = (data ?? []).filter((b) => b.active && b.qrToken)
  const list = every.filter((b) => matches(q, b.name, b.address))

  return (
    <section>
      <h2 className="mb-1 text-xl">Códigos QR</h2>
      <p className="mb-3 text-ink-2">Uno por gimnasio. Péguelo en recepción: la persona lo escanea con la app Recallyah.</p>
      {every.length > 4 && (
        <div className="mb-3">
          <SearchBox value={q} onChange={setQ} placeholder="Buscar gimnasio" />
        </div>
      )}
      {loading && !data && <Loading />}
      {error && <ErrorBox text={error} onRetry={reload} />}
      <ul className="qr-list">
        {list.map((b) => (
          <li key={b.id} className="qr-row">
            <QrCode value={qrUrl(b.qrToken!)} size={96} label={`Código QR de ${b.name}`} />
            <div className="min-w-0 flex-1">
              <div className="sede-title">
                <h3 className="sede-name">{b.name}</h3>
                {b.isMain && <span className="sede-tag">Principal</span>}
              </div>
              <p className="sede-meta">
                <span>
                  {b.members} {b.members === 1 ? 'persona' : 'personas'}
                </span>
                {b.address && <span>{b.address}</span>}
              </p>
            </div>
            <div className="qr-actions">
              <button className="btn btn-primary" onClick={() => setPrinting(b)}>
                <Printer size={16} aria-hidden />
                Imprimir
              </button>
              <Link to={`/mi-gimnasio/sedes/${b.id}`} className="btn no-underline">
                <ExternalLink size={16} aria-hidden />
                Ver gimnasio
              </Link>
            </div>
          </li>
        ))}
      </ul>
      {printing && <QrPoster gymName={gymName} branchName={printing.isMain ? null : printing.name} value={qrUrl(printing.qrToken!)} />}
      <p className="mt-6 text-sm text-ink-2">
        <a href="#/terminos" target="_blank" rel="noreferrer" className="font-bold text-ink underline">
          Términos y condiciones de Recallyah Board
        </a>
      </p>
    </section>
  )
}
