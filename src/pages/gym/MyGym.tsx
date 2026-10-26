import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ChevronRight, Clock, MapPin, Phone, Plus } from 'lucide-react'
import * as api from '../../lib/api'
import type { Branch } from '../../lib/api'
import { useSession } from '../../data/session'
import { useToast } from '../../components/toast'
import { ErrorBox, Loading, useLoad } from '../../components/ui'
import BranchWizard from './BranchWizard'
import SearchBox, { matches } from '../../components/SearchBox'
import { PLAN_LABEL } from '../../lib/qr'
import { sedeColor } from '../../lib/sedeColor'
import Team from './Team'
import GymConfig from './GymConfig'
import History from './History'
import BillingSummary from './BillingSummary'

type Tab = 'gimnasio' | 'equipo' | 'config' | 'historial'

/** "Mi gimnasio": sus sedes, su equipo, la configuración y el historial, en pestañas. */
export default function MyGym() {
  const { can } = useSession()
  const [params, setParams] = useSearchParams()
  const { data, error, loading, reload, setData } = useLoad(api.settings, [])

  const tabs: Array<{ id: Tab; label: string; show: boolean }> = [
    { id: 'gimnasio', label: 'Gimnasios', show: true },
    { id: 'equipo', label: 'Equipo', show: can('staff:write') },
    { id: 'config', label: 'Configuración', show: can('settings') },
    { id: 'historial', label: 'Historial', show: can('settings') },
  ]
  const visible = tabs.filter((t) => t.show)
  const tab = (visible.find((t) => t.id === params.get('tab'))?.id ?? 'gimnasio') as Tab

  if (loading && !data) return <Loading />
  if (error || !data) return <ErrorBox text={error ?? 'No se pudo cargar.'} onRetry={reload} />

  return (
    <>
      <header className="gym-hero">
        <p className="gym-hero-kicker">{data.name}</p>
        <h1>Mis gimnasios</h1>
      </header>
      <div className="tabs tabs-xl mb-8" role="tablist" aria-label="Secciones de Mis gimnasios">
        {visible.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className="tab" onClick={() => setParams({ tab: t.id }, { replace: true })}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'gimnasio' && (
        <>
          {can('settings') && <BillingSummary />}
          <BranchesSection editable={can('gym:edit')} country={data.country} onChanged={reload} />
        </>
      )}
      {tab === 'equipo' && <Team />}
      {tab === 'config' && <GymConfig gym={data} onChange={(g) => setData(g)} />}
      {tab === 'historial' && <History />}
    </>
  )
}

// ── Sedes ────────────────────────────────────────────────────────────────────

function BranchesSection({ editable, country, onChanged }: { editable: boolean; country: string; onChanged: () => void }) {
  const toast = useToast()
  const { data, error, loading, reload } = useLoad(api.branches, [])
  const [adding, setAdding] = useState(false)
  const [q, setQ] = useState('')
  const shown = (data ?? []).filter((b) => matches(q, b.name, b.address, b.phone, b.managerName))
  const pending = (b: Branch) => !b.address && !b.hours
  const pendingQr = (b: Branch) => b.active && !b.qrPrintedAt

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl">Sus gimnasios</h2>
        {editable && (
          <button className="btn btn-primary" onClick={() => setAdding(true)}>
            <Plus size={17} aria-hidden />
            Agregar gimnasio
          </button>
        )}
      </div>
      {loading && !data && <Loading />}
      {error && <ErrorBox text={error} onRetry={reload} />}
      {data && data.length > 3 && (
        <div className="mb-3">
          <SearchBox value={q} onChange={setQ} placeholder="Buscar gimnasio por nombre o dirección" />
        </div>
      )}
      {data && shown.length === 0 && <p className="panel m-0 p-5 text-ink-2">Ningún gimnasio coincide con “{q}”.</p>}
      {data && shown.length > 0 && (
        <ul className="sede-list">
          {shown.map((b) => (
            <li key={b.id} className="sede-row">
              <span className="sede-pin" style={{ background: `${sedeColor(b.id)}22`, color: sedeColor(b.id) }}>
                <MapPin size={22} aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <div className="sede-title">
                  <h3 className="sede-name">
                    <Link to={`/mi-gimnasio/sedes/${b.id}`}>{b.name}</Link>
                  </h3>
                  {b.isMain && <span className="sede-tag">Principal</span>}
                  {!b.active && <span className="sede-tag sede-tag-late">Inactiva</span>}
                  {!pending(b) && pendingQr(b) && <span className="sede-tag sede-tag-late">Falta imprimir el QR</span>}
                </div>
                {pending(b) ? (
                  <p className="sede-empty">Falta completar sus datos: nombre, dirección, teléfono y horario.</p>
                ) : (
                  <p className="sede-meta">
                    {b.address && (
                      <span>
                        <MapPin size={15} aria-hidden /> {b.address}
                      </span>
                    )}
                    {b.phone && (
                      <span>
                        <Phone size={15} aria-hidden /> {b.phone}
                      </span>
                    )}
                    {b.hours && (
                      <span>
                        <Clock size={15} aria-hidden /> {b.hours}
                      </span>
                    )}
                  </p>
                )}
              </div>
              <span className="sede-count">
                <strong>{b.members}</strong>
                <small>{b.members === 1 ? 'cliente' : 'clientes'}</small>
              </span>
              <span className="sede-plan">
                <small>Plan</small>
                {PLAN_LABEL[b.plan]}
              </span>
              {pending(b) ? (
                <Link to={`/mi-gimnasio/sedes/${b.id}`} className="btn btn-primary sede-cta no-underline">
                  Completar
                </Link>
              ) : pendingQr(b) ? (
                <Link to={`/mi-gimnasio/sedes/${b.id}?tab=qr`} className="btn btn-primary sede-cta no-underline">
                  Imprimir QR
                </Link>
              ) : (
                <ChevronRight size={20} className="text-ink-3" aria-hidden />
              )}
            </li>
          ))}
        </ul>
      )}
      {adding && (
        <BranchWizard
          branch={null}
          country={country}
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false)
            toast.show('Gimnasio guardado.')
            reload()
            onChanged()
          }}
        />
      )}
    </section>
  )
}
