import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Plus, Search } from 'lucide-react'
import * as api from '../lib/api'
import { useToast } from '../components/toast'
import { Empty, ErrorBox, Modal, PageHeader, SkeletonList, TextField, useLoad } from '../components/ui'
import { addMonthsKey, todayKey } from '../lib/format'

export default function Clients() {
  const toast = useToast()
  const [q, setQ] = useState('')
  const [debounced, setDebounced] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q), 220)
    return () => clearTimeout(t)
  }, [q])

  const clients = useLoad(() => api.members('all', debounced), [debounced])
  const requests = useLoad(() => api.joinRequests('pending'), [])
  const inbody = useLoad(() => api.inbodyOverview(), [])
  const lastOf = new Map((inbody.data?.rows ?? []).map((r) => [r.id, r.last]))

  const decide = async (r: api.JoinRequest, ok: boolean) => {
    setBusy(r.id)
    try {
      if (ok) await api.approveJoin(r.id)
      else await api.rejectJoin(r.id)
      toast.show(ok ? 'Persona aceptada.' : 'Solicitud rechazada.')
      requests.reload()
      clients.reload()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'No se pudo completar.')
    } finally {
      setBusy(null)
    }
  }

  const pending = requests.data ?? []
  const list = clients.data ?? []

  return (
    <>
      <PageHeader
        title="Clientes"
        subtitle="Toque a una persona para ver y ajustar su rutina y su InBody."
        action={
          <button className="btn btn-primary" onClick={() => setAdding(true)}>
            <Plus size={17} aria-hidden />
            Agregar cliente
          </button>
        }
      />

      {pending.length > 0 && (
        <section className="panel mb-5 p-5" aria-label="Solicitudes">
          <h2 className="mb-3">Quieren unirse ({pending.length})</h2>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {pending.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3">
                <span className="min-w-0">
                  <b className="block truncate">{r.name || r.email}</b>
                  {r.name && <span className="block truncate text-ink-2">{r.email}</span>}
                </span>
                <span className="flex gap-2">
                  <button className="btn" disabled={busy === r.id} onClick={() => decide(r, false)}>
                    Rechazar
                  </button>
                  <button className="btn btn-primary" disabled={busy === r.id} onClick={() => decide(r, true)}>
                    Aceptar
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <label className="picker-search mb-4">
        <span className="sr-only">Buscar cliente</span>
        <Search size={19} aria-hidden />
        <input type="search" placeholder="Buscar por nombre o correo" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>

      {clients.loading && !clients.data && <SkeletonList />}
      {clients.error && <ErrorBox text={clients.error} onRetry={clients.reload} />}
      {clients.data && list.length === 0 && (
        <Empty title={debounced ? 'No encontramos a nadie con ese nombre' : 'Todavía no hay clientes'}>
          {debounced
            ? 'Pruebe con otro nombre o correo.'
            : 'Agregue a su primera persona con el botón de arriba, o imprima el código QR (el ícono de arriba) y péguelo en recepción.'}
        </Empty>
      )}
      {list.length > 0 && (
        <ul className="panel m-0 list-none overflow-hidden p-0">
          {list.map((m) => {
            const l = lastOf.get(m.id)
            const parts = l
              ? [l.weightKg !== null && `${l.weightKg} kg`, l.bodyFatPct !== null && `${l.bodyFatPct}% grasa`, l.muscleMassKg !== null && `${l.muscleMassKg} kg músculo`].filter(Boolean)
              : []
            return (
              <li key={m.id} className="border-b border-line last:border-b-0">
                <Link to={`/clientes/${m.id}`} className="client-row">
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-sm font-bold text-[var(--accent)]">
                      {m.fullName.trim().charAt(0).toUpperCase()}
                    </span>
                    <span className="min-w-0">
                      <b className="block truncate">{m.fullName}</b>
                      <span className="block truncate text-ink-2">{m.email}</span>
                    </span>
                  </span>
                  <span className="flex flex-wrap items-center gap-x-5 gap-y-1">
                    <span className="text-sm tabular-nums text-ink-2">{parts.length ? parts.join(' · ') : <span className="text-ink-3">Sin InBody</span>}</span>
                    <span className={m.routine ? 'font-semibold' : 'text-ink-3'}>{m.routine ? m.routine.name : 'Sin rutina'}</span>
                    <ChevronRight size={18} className="text-ink-3" aria-hidden />
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}

      {adding && (
        <AddClient
          onClose={() => setAdding(false)}
          onAdded={(name) => {
            setAdding(false)
            toast.show(`${name} agregado.`)
            clients.reload()
          }}
        />
      )}
    </>
  )
}

function AddClient({ onClose, onAdded }: { onClose: () => void; onAdded: (name: string) => void }) {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  return (
    <Modal title="Agregar cliente" onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={async (e) => {
          e.preventDefault()
          setBusy(true)
          setError(null)
          try {
            // El backend pide fechas de cobro; este panel no cobra, así que queda sin vencimiento próximo.
            const today = todayKey()
            await api.createMember({
              fullName: fullName.trim(),
              email: email.trim().toLowerCase(),
              startDate: today,
              dueDate: addMonthsKey(today, 120),
              inbody: true,
              inbodyEveryWeeks: 4,
            })
            onAdded(fullName.trim())
          } catch (err) {
            setError(err instanceof Error ? err.message : 'No se pudo agregar.')
            setBusy(false)
          }
        }}
      >
        <TextField label="Nombre" required minLength={2} value={fullName} onChange={(e) => setFullName(e.target.value)} autoFocus />
        <TextField label="Correo" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="correo@ejemplo.com" />
        {error && <p className="font-bold text-late">{error}</p>}
        <div className="flex justify-end gap-3">
          <button type="button" className="btn" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Guardando…' : 'Agregar'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
