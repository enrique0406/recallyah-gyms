import { useEffect, useState } from 'react'
import { ExternalLink, Printer } from 'lucide-react'
import { Link } from 'react-router-dom'
import * as api from '../../lib/api'
import type { Branch, GymSettings } from '../../lib/api'
import { useToast } from '../../components/toast'
import { ErrorBox, Loading, SelectField, useLoad } from '../../components/ui'
import { QrCode, QrPoster } from '../../components/QrCode'
import { PLAN_LABEL, qrUrl } from '../../lib/qr'
import SearchBox, { matches } from '../../components/SearchBox'

/** Configuración: los avisos de vencimiento y los códigos QR de todas las sedes con su plan. */
export default function GymConfig({ gym, onChange }: { gym: GymSettings; onChange: (g: GymSettings) => void }) {
  return (
    <div className="flex flex-col gap-6">
      <Reminders gym={gym} onChange={onChange} />
      <QrList gymName={gym.name} />
    </div>
  )
}

function Reminders({ gym, onChange }: { gym: GymSettings; onChange: (g: GymSettings) => void }) {
  const toast = useToast()
  const [days, setDays] = useState(String(gym.reminderDays))
  return (
    <section>
      <h2 className="mb-3 text-xl">Avisos de vencimiento</h2>
      <div className="panel flex flex-wrap items-end gap-6 p-5">
        <SelectField
          label="Marcar “por vencer” cuántos días antes"
          value={days}
          onChange={async (e) => {
            setDays(e.target.value)
            try {
              await api.saveConfig(Number(e.target.value))
              onChange({ ...gym, reminderDays: Number(e.target.value) })
              toast.show('Guardado.')
            } catch (err) {
              toast.error(err instanceof Error ? err.message : 'No se pudo guardar.')
            }
          }}
          hint="Con esto se arma la lista de “a quién cobrar”."
        >
          {[3, 5, 7, 10, 14, 21, 30].map((n) => (
            <option key={n} value={n}>
              {n} días
            </option>
          ))}
        </SelectField>
      </div>
    </section>
  )
}

/** Un código QR por sede, cada uno con su plan de Recallyah y sus clientes. */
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
      <p className="mb-3 text-ink-2">Uno por gimnasio. Péguelo en recepción: el cliente lo escanea con la app Recallyah.</p>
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
              <p className="qr-plan">
                Plan: <strong>{PLAN_LABEL[b.plan]}</strong>
              </p>
              <p className="sede-meta">
                <span>
                  {b.members} {b.members === 1 ? 'cliente' : 'clientes'}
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
