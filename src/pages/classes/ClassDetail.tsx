import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BellRing, ChevronLeft, Pencil, Send, Trash2, XCircle } from 'lucide-react'
import * as api from '../../lib/api'
import type { ClassFields, ClassResponseRow } from '../../lib/api'
import { Avatar } from '../../components/board'
import { Confirm, Empty, ErrorBox, Loading, PageHeader, useLoad } from '../../components/ui'
import { useToast } from '../../components/toast'
import { useSession } from '../../data/session'
import { dayText, STATUS_LABEL, timeText } from './Classes'
import RoutineView from '../routines/RoutineView'

// Una clase publicada: quién se apunta, quién no va y quién no ha respondido.
// Las columnas salen de los datos que el gimnasio decidió pedir.
type Tab = 'going' | 'declined' | 'pending'
const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'going', label: 'Se apuntan' },
  { id: 'declined', label: 'No van' },
  { id: 'pending', label: 'Sin responder' },
]
const NIVEL: Record<string, string> = { principiante: 'Principiante', intermedio: 'Intermedio', avanzado: 'Avanzado' }

export default function ClassDetail() {
  const { id = '' } = useParams()
  const { can } = useSession()
  const toast = useToast()
  const cls = useLoad(() => api.gymClass(id), [id])
  const [tab, setTab] = useState<Tab>('going')
  const res = useLoad(() => api.classResponses(id, tab), [id, tab])
  const [q, setQ] = useState('')
  const [confirm, setConfirm] = useState<'cancel' | 'delete' | null>(null)
  const [busy, setBusy] = useState(false)
  const write = can('members:write')

  if (cls.error && !cls.data) return <ErrorBox text={cls.error} onRetry={cls.reload} />
  const c = cls.data
  if (!c) return <Loading />

  const publish = async () => {
    setBusy(true)
    try {
      await api.publishClass(id)
      toast.show('Publicada: la app avisó a las personas elegidas.')
      cls.reload()
    } catch {
      toast.error('No se pudo publicar.')
    } finally {
      setBusy(false)
    }
  }
  const remind = async () => {
    setBusy(true)
    try {
      const r = await api.remindClass(id)
      toast.show(r.sent > 0 ? `Recordatorio enviado a ${r.sent} ${r.sent === 1 ? 'dispositivo' : 'dispositivos'}.` : 'Nadie tenía notificaciones activas.')
    } catch {
      toast.error('No se pudo enviar el recordatorio.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        back={
          <Link to="/clases" className="inline-flex items-center gap-1 text-ink-2">
            <ChevronLeft size={16} aria-hidden />
            Clases
          </Link>
        }
        title={
          <span className="flex flex-wrap items-center gap-3">
            {c.title}
            <span className="chip text-sm">{STATUS_LABEL[c.status]}</span>
          </span>
        }
        subtitle={
          <>
            <span className="capitalize">{dayText(c.startsAt)}</span> · {timeText(c.startsAt)} · {c.durationMin} min
            {c.instructor ? ` · ${c.instructor}` : ''}
            {c.location ? ` · ${c.location}` : ''}
          </>
        }
        action={
          write && c.status !== 'cancelled' ? (
            <div className="flex flex-wrap gap-2">
              {c.status === 'draft' && (
                <button className="btn btn-primary" disabled={busy} onClick={() => void publish()}>
                  <Send size={16} aria-hidden />
                  Publicar y avisar
                </button>
              )}
              <Link to={`/clases/${id}/editar`} className="btn">
                <Pencil size={16} aria-hidden />
                Editar
              </Link>
              {c.status === 'draft' ? (
                <button className="btn" onClick={() => setConfirm('delete')}>
                  <Trash2 size={16} aria-hidden />
                  Borrar
                </button>
              ) : (
                <button className="btn" onClick={() => setConfirm('cancel')}>
                  <XCircle size={16} aria-hidden />
                  Cancelar clase
                </button>
              )}
            </div>
          ) : undefined
        }
      />

      {c.description && <p className="mb-4 max-w-prose text-ink-2">{c.description}</p>}

      {c.routineId && <ClassRoutine routineId={c.routineId} />}

      {c.status === 'draft' && <Empty title="Todavía no se envió">Esta clase es un borrador. Cuando la publique, la app avisa a las personas elegidas ({c.recipients}).</Empty>}

      {c.status !== 'draft' && (
        <>
          <div className="mb-4 grid grid-cols-3 gap-3 max-sm:grid-cols-1">
            <Stat label="Se apuntan" value={c.going} hint={c.capacity ? `${c.seats} de ${c.capacity} cupos` : c.seats > c.going ? `${c.seats} cupos con acompañantes` : undefined} />
            <Stat label="No van" value={c.declined} />
            <Stat label="Sin responder" value={c.pending} />
          </div>

          <section className="panel overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
              <div className="tabs" role="tablist" aria-label="Respuestas">
                {TABS.map((t) => (
                  <button key={t.id} role="tab" aria-selected={tab === t.id} className="tab" onClick={() => setTab(t.id)}>
                    {t.label}
                  </button>
                ))}
              </div>
              {write && c.status === 'published' && tab === 'pending' && (
                <button className="btn btn-sm" disabled={busy} onClick={() => void remind()}>
                  <BellRing size={15} aria-hidden />
                  Recordarles por la app
                </button>
              )}
            </div>
            {res.error && !res.data && <ErrorBox text={res.error} onRetry={res.reload} />}
            {!res.data && !res.error && <Loading />}
            {res.data && res.data.rows.length === 0 && <p className="px-4 py-6 text-ink-2">Nadie en esta lista.</p>}
            {res.data && res.data.rows.length > 0 && (() => {
              const needle = q.trim().toLowerCase()
              const rows = needle
                ? res.data.rows.filter((r) => r.name.toLowerCase().includes(needle) || r.email.toLowerCase().includes(needle))
                : res.data.rows
              return (
                <>
                  {res.data.rows.length > 8 && (
                    <div className="border-b border-line px-4 py-3">
                      <input
                        className="input !h-9"
                        type="search"
                        placeholder="Buscar por nombre o correo"
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                      />
                      <p className="mt-2 text-sm text-ink-2">
                        {rows.length} de {res.data.rows.length} {res.data.rows.length === 1 ? 'persona' : 'personas'}
                      </p>
                    </div>
                  )}
                  {rows.length === 0 ? (
                    <p className="px-4 py-6 text-ink-2">Nadie coincide con “{q}”.</p>
                  ) : (
                    <Table rows={rows} fields={res.data.fields} showAnswers={tab === 'going'} />
                  )}
                </>
              )
            })()}
          </section>
        </>
      )}

      {confirm === 'cancel' && (
        <Confirm title="Cancelar la clase" confirmLabel="Cancelar clase" danger onClose={() => setConfirm(null)} onConfirm={async () => { await api.cancelClass(id); cls.reload() }}>
          La app avisa a quienes se apuntaron y a quienes aún no respondieron.
        </Confirm>
      )}
      {confirm === 'delete' && (
        <Confirm title="Borrar el borrador" confirmLabel="Borrar" danger onClose={() => setConfirm(null)} onConfirm={async () => { await api.deleteClass(id); window.location.hash = '#/clases' }}>
          El borrador se elimina. No se envió nada a la app.
        </Confirm>
      )}
    </>
  )
}

function Stat({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="panel px-4 py-3">
      <div className="text-sm text-ink-2">{label}</div>
      <div className="text-2xl font-extrabold">{value}</div>
      {hint && <div className="text-xs text-ink-2">{hint}</div>}
    </div>
  )
}

function Table({ rows, fields, showAnswers }: { rows: ClassResponseRow[]; fields: ClassFields; showAnswers: boolean }) {
  const cols: Array<{ key: string; label: string; get: (r: ClassResponseRow) => string }> = []
  if (showAnswers) {
    if (fields.cedula !== 'off') cols.push({ key: 'cedula', label: 'Cédula', get: (r) => r.answers.cedula ?? '—' })
    if (fields.telefono !== 'off') cols.push({ key: 'tel', label: 'Teléfono', get: (r) => r.answers.telefono ?? r.memberPhone ?? '—' })
    if (fields.nivel !== 'off') cols.push({ key: 'nivel', label: 'Nivel', get: (r) => NIVEL[r.answers.nivel ?? ''] ?? '—' })
    if (fields.nota !== 'off') cols.push({ key: 'nota', label: 'Nota', get: (r) => r.answers.nota ?? '—' })
    for (const q of fields.custom) cols.push({ key: q.id, label: q.label, get: (r) => r.answers.custom?.[q.id] ?? '—' })
    if (fields.acompanante) cols.push({ key: 'acomp', label: 'Acomp.', get: (r) => (r.companion ? '+1' : '—') })
  } else {
    cols.push({ key: 'tel', label: 'Teléfono', get: (r) => r.memberPhone ?? '—' })
  }
  return (
    <div className="attendees-wrap">
      <table className="w-full text-left">
        <thead>
          <tr className="text-xs uppercase tracking-wide text-ink-2">
            <th className="px-4 py-2 font-semibold">Persona</th>
            {cols.map((c) => (
              <th key={c.key} className="px-3 py-2 font-semibold">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.memberId} className="border-b border-line last:border-b-0">
              <td className="px-4 py-2">
                <div className="flex items-center gap-3">
                  <Avatar name={r.name} size={30} />
                  <div className="min-w-0">
                    <div className="font-semibold">{r.name}</div>
                    <div className="truncate text-sm text-ink-2">
                      {r.email}
                      {!r.hasApp && ' · sin la app'}
                    </div>
                  </div>
                </div>
              </td>
              {cols.map((c) => (
                <td key={c.key} className="max-w-[260px] px-3 py-2 text-sm">
                  {c.get(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** La rutina que se trabaja en la clase, como la ven los clientes en la app. */
function ClassRoutine({ routineId }: { routineId: string }) {
  const { data } = useLoad(() => api.routine(routineId), [routineId])
  if (!data) return null
  return (
    <section className="mb-5" aria-label="Rutina de la clase">
      <h2 className="mb-3 text-lg">Rutina de la clase: {data.name}</h2>
      <RoutineView routine={data} />
    </section>
  )
}
