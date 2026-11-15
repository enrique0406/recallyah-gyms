import { useState, useEffect } from 'react'
import type { ReactNode } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ChevronLeft, Clock, Dumbbell, Mail, MapPin, Pencil, Phone, Printer, User, Users } from 'lucide-react'
import * as api from '../../lib/api'
import type { Branch } from '../../lib/api'
import { useSession } from '../../data/session'
import { useToast } from '../../components/toast'
import { ErrorBox, Loading, useLoad } from '../../components/ui'
import { QrCode, QrPoster } from '../../components/QrCode'
import { qrUrl } from '../../lib/qr'
import { hoursText, readSchedule, timeLabel } from '../../lib/schedule'
import BranchWizard from './BranchWizard'

type Tab = 'info' | 'qr'

/** Una sede: su información y su código QR. Modelo "solo rutinas": sin equipo ni plan. */
export default function BranchPage() {
  const { id } = useParams()
  const { can } = useSession()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const settings = useLoad(api.settings, [])
  const { data, error, loading, reload } = useLoad(api.branches, [])
  const [editing, setEditing] = useState(false)
  const want = params.get('tab')
  const tab: Tab = want === 'qr' ? 'qr' : 'info'
  const go = (t: Tab) => setParams(t === 'info' ? {} : { tab: t }, { replace: true })

  if (loading && !data) return <Loading />
  const b = data?.find((x) => x.id === id)
  if (error || !b) return <ErrorBox text={error ?? 'No encontramos ese gimnasio.'} onRetry={reload} />

  return (
    <>
      <Link to="/mi-gimnasio" className="mb-3 inline-flex items-center gap-1 text-ink-2 no-underline hover:text-ink">
        <ChevronLeft size={18} aria-hidden />
        Mis gimnasios
      </Link>
      <header className="gym-hero">
        <p className="gym-hero-kicker">{b.isMain ? 'Gimnasio principal' : 'Gimnasio'}</p>
        <h1>{b.name}</h1>
      </header>

      <div className="stat-strip">
        <Stat icon={<Users size={18} aria-hidden />} label="Personas" value={String(b.members)} />
        <Stat icon={<MapPin size={18} aria-hidden />} label="Estado" value={b.active ? 'Activa' : 'Inactiva'} tone={b.active ? 'ok' : 'late'} />
      </div>

      <div className="tabs tabs-xl mb-5" role="tablist" aria-label="Secciones del gimnasio">
        <button role="tab" aria-selected={tab === 'info'} className="tab" onClick={() => go('info')}>
          Información
        </button>
        <button role="tab" aria-selected={tab === 'qr'} className="tab" onClick={() => go('qr')}>
          Código QR
        </button>
      </div>

      {tab === 'info' && <Info branch={b} editable={can('gym:edit')} onEdit={() => setEditing(true)} />}
      {tab === 'qr' && <QrTab branch={b} gymName={settings.data?.name ?? b.name} onPrinted={reload} />}

      {editing && (
        <BranchWizard
          branch={b}
          country={settings.data?.country ?? 'CR'}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false)
            toast.show('Gimnasio guardado.')
            reload()
          }}
        />
      )}
    </>
  )
}

function Stat({ icon, label, value, tone, action }: { icon: ReactNode; label: string; value: string; tone?: 'ok' | 'late'; action?: { label: string; onClick: () => void } }) {
  return (
    <div className="stat">
      <span className="stat-label">
        {icon}
        {label}
      </span>
      <strong className={tone ? `stat-${tone}` : ''}>{value}</strong>
      {action && (
        <button type="button" className="stat-action" onClick={action.onClick}>
          {action.label}
        </button>
      )}
    </div>
  )
}

function Card({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section className="panel info-card">
      <h2>
        <span className="info-ico">{icon}</span>
        {title}
      </h2>
      {children}
    </section>
  )
}

function Info({ branch: b, editable, onEdit }: { branch: Branch; editable: boolean; onEdit: () => void }) {
  const s = b.schedule ? readSchedule(b.schedule) : null
  const rows: Array<[string, { open: boolean; from: string; to: string }]> | null = s
    ? [
        ['Lunes a viernes', s.weekdays],
        ['Sábado', s.saturday],
        ['Domingo', s.sunday],
      ]
    : null
  const empty = !b.address && !b.phone && !b.hours

  if (empty)
    return (
      <div className="panel info-empty">
        <p>Este gimnasio aún no tiene datos. Agregue su dirección, contacto y horario para que las personas lo encuentren.</p>
        {editable && (
          <button className="btn btn-primary" onClick={onEdit}>
            <Pencil size={15} aria-hidden />
            Completar datos
          </button>
        )}
      </div>
    )

  return (
    <div className="flex flex-col gap-4">
      {editable && (
        <div className="flex justify-end">
          <button className="btn" onClick={onEdit}>
            <Pencil size={15} aria-hidden />
            Editar información
          </button>
        </div>
      )}
      <div className="info-grid">
        <Card icon={<MapPin size={17} aria-hidden />} title="Ubicación">
          <Line label="Dirección" value={b.address} />
          <Line label="Cómo llegar" value={b.reference} />
        </Card>

        <Card icon={<Phone size={17} aria-hidden />} title="Contacto">
          <Line label="Teléfono" value={b.phone} />
          <Line label="WhatsApp" value={b.whatsapp} />
          <Line label="Correo" value={b.email} icon={<Mail size={14} aria-hidden />} />
          <Line label="Atiende" value={b.managerName} icon={<User size={14} aria-hidden />} />
        </Card>

        <Card icon={<Clock size={17} aria-hidden />} title="Horario">
          {rows ? (
            rows.map(([label, d]) => <Line key={label} label={label} value={d.open ? `${timeLabel(d.from)} a ${timeLabel(d.to)}` : 'Cerrado'} />)
          ) : (
            <Line label="Horario" value={b.hours ?? (s ? hoursText(s) : null)} />
          )}
        </Card>

        <Card icon={<Dumbbell size={17} aria-hidden />} title="Servicios">
          {b.services.length > 0 ? (
            <div className="wiz-chips">
              {b.services.map((x) => (
                <span key={x} className="svc-chip">
                  {x}
                </span>
              ))}
            </div>
          ) : (
            <p className="m-0 text-ink-3">Sin servicios agregados.</p>
          )}
        </Card>
      </div>
    </div>
  )
}

function Line({ label, value, icon }: { label: string; value: string | null; icon?: ReactNode }) {
  return (
    <div className="info-line">
      <span className="info-label">
        {icon}
        {label}
      </span>
      <span className={value ? 'info-value' : 'info-value text-ink-3'}>{value || 'Sin agregar'}</span>
    </div>
  )
}

function QrTab({ branch: b, gymName, onPrinted }: { branch: Branch; gymName: string; onPrinted: () => void }) {
  const [printing, setPrinting] = useState(false)
  useEffect(() => {
    if (!printing) return
    void api.qrPrinted(b.id).then(onPrinted).catch(() => undefined)
    const t = setTimeout(() => {
      window.print()
      setPrinting(false)
    }, 250)
    return () => clearTimeout(t)
  }, [printing])

  if (!b.qrToken) return <p className="panel m-0 p-5 text-ink-2">Este gimnasio aún no tiene código QR.</p>
  return (
    <div className="panel qr-tab">
      <QrCode value={qrUrl(b.qrToken)} size={220} label={`Código QR de ${b.name}`} />
      <div className="flex min-w-0 flex-1 flex-col items-start gap-3">
        <h2 className="text-xl">Código QR de {b.name}</h2>
        <p className="m-0 max-w-prose text-ink-2">
          Péguelo en recepción. La persona lo escanea con la app Recallyah, queda vinculada a su gimnasio y usted le asigna su rutina. Si necesita cambiarlo, escríbanos por WhatsApp.
        </p>
        <button className="btn btn-primary" onClick={() => setPrinting(true)}>
          <Printer size={16} aria-hidden />
          Imprimir cartel
        </button>
      </div>
      {printing && <QrPoster gymName={gymName} branchName={b.isMain ? null : b.name} value={qrUrl(b.qrToken)} />}
    </div>
  )
}

