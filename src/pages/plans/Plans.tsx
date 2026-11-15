import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, ChevronRight, Dumbbell, Pencil, Plus } from 'lucide-react'
import * as api from '../../lib/api'
import type { Plan, PlanDuration, PlanKind } from '../../lib/api'
import { useSession } from '../../data/session'
import { useSede } from '../../data/sede'
import { useToast } from '../../components/toast'
import { Confirm, ErrorBox, Loading, Modal, PageHeader, SelectField, TextField, useLoad } from '../../components/ui'
import { colones, DURATION_LABEL, parseColones } from '../../lib/format'

const KIND_LABEL: Record<PlanKind, string> = {
  individual: 'Individual',
  pareja: 'En pareja',
  familiar: 'Familiar',
  estudiante: 'Estudiante',
  otro: 'Otro',
}
const KINDS = Object.keys(KIND_LABEL) as PlanKind[]
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' })

/** Planes y servicios: planes de membresía (aquí) y atajos a clases y rutinas. */
export default function Plans() {
  const { can } = useSession()
  const toast = useToast()
  const editable = can('plans:write')
  const { sedeId } = useSede()
  const { data: all, error, loading, reload } = useLoad(api.plans, [])
  // Con una sede elegida: los planes de esa sede y los que valen para todas.
  const data = all && sedeId ? all.filter((p) => !p.branchId || p.branchId === sedeId) : all
  const [editing, setEditing] = useState<Plan | 'new' | null>(null)
  const [removing, setRemoving] = useState<Plan | null>(null)

  return (
    <>
      <PageHeader
        title="Planes y servicios"
        subtitle="Los precios son solo de referencia: sirven para saber a quién cobrar y cuánto. Recallyah no cobra a sus clientes."
      />

      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <h2>Planes de membresía</h2>
          {editable && (
            <button className="btn btn-primary" onClick={() => setEditing('new')}>
              <Plus size={20} aria-hidden />
              Crear plan
            </button>
          )}
        </div>
        {loading && !data && <Loading />}
        {error && <ErrorBox text={error} onRetry={reload} />}
        {data && data.length === 0 && (
          <div className="panel p-8 text-center">
            <h3 className="text-xl">Todavía no hay planes</h3>
            <p className="mx-auto mt-2 max-w-prose text-lg text-ink-2">
              Cree el primero (por ejemplo “Mensual”, ₡25 000). Cada cliente tiene un plan y de ahí sale cuánto se le cobra.
            </p>
            {editable && (
              <button className="btn btn-primary mt-5" onClick={() => setEditing('new')}>
                <Plus size={20} aria-hidden />
                Crear el primer plan
              </button>
            )}
          </div>
        )}
        {data && data.length > 0 && (
          <ul className="grid list-none grid-cols-3 gap-5 p-0 max-xl:grid-cols-2 max-md:grid-cols-1">
            {data.map((p) => (
              <li key={p.id} className={`panel flex flex-col gap-3 p-6 ${p.active ? '' : 'opacity-60'}`}>
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-xl">{p.name}</h3>
                  {!p.active && <span className="rounded-full bg-sunk px-3 py-0.5 text-sm font-semibold text-ink-2">Inactivo</span>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-sunk px-3 py-0.5 text-sm font-semibold text-ink-2">{KIND_LABEL[p.kind]}</span>
                  {p.offerActive && <span className="rounded-full bg-accent/15 px-3 py-0.5 text-sm font-bold text-accent">Oferta</span>}
                </div>
                {p.offerActive && p.offerPrice != null ? (
                  <div>
                    <div className="text-3xl font-bold tabular-nums text-accent">{colones(p.offerPrice)}</div>
                    <div className="text-lg text-ink-3 line-through tabular-nums">{colones(p.price)}</div>
                    {p.offerUntil && <div className="text-sm font-semibold text-ink-2">Oferta hasta el {fmtDate(p.offerUntil)}</div>}
                  </div>
                ) : (
                  <div className="text-3xl font-bold tabular-nums">{colones(p.price)}</div>
                )}
                <div className="text-lg text-ink-2">
                  {DURATION_LABEL[p.duration]} · {p.branchName ?? 'Todos los gimnasios'}
                </div>
                <div className="text-ink-2">
                  {p.members} {p.members === 1 ? 'cliente' : 'clientes'}
                </div>
                {editable && (
                  <div className="mt-auto flex gap-2 pt-2">
                    <button className="btn" onClick={() => setEditing(p)}>
                      <Pencil size={18} aria-hidden />
                      Editar
                    </button>
                    <button className="btn" onClick={() => setRemoving(p)}>
                      {p.members > 0 ? 'Desactivar' : 'Quitar'}
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-10">
        <h2 className="mb-4">Otros servicios</h2>
        <div className="grid grid-cols-2 gap-5 max-md:grid-cols-1">
          <Link to="/clases" className="panel card-hover flex items-center gap-4 p-6 no-underline">
            <CalendarDays size={32} className="shrink-0 text-accent" aria-hidden />
            <span className="flex-1">
              <span className="block text-xl font-bold text-ink">Clases</span>
              <span className="text-lg text-ink-2">Horario, cupos y avisos a los clientes.</span>
            </span>
            <ChevronRight size={22} className="text-ink-3" aria-hidden />
          </Link>
          {can('routines') && (
            <Link to="/rutinas" className="panel card-hover flex items-center gap-4 p-6 no-underline">
              <Dumbbell size={32} className="shrink-0 text-accent" aria-hidden />
              <span className="flex-1">
                <span className="block text-xl font-bold text-ink">Rutinas</span>
                <span className="text-lg text-ink-2">Plantillas del gimnasio para asignar a los clientes.</span>
              </span>
              <ChevronRight size={22} className="text-ink-3" aria-hidden />
            </Link>
          )}
        </div>
      </section>

      {editing && (
        <PlanForm
          plan={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            toast.show('Plan guardado.')
            reload()
          }}
        />
      )}
      {removing && (
        <Confirm
          title={removing.members > 0 ? `¿Desactivar el plan ${removing.name}?` : `¿Quitar el plan ${removing.name}?`}
          confirmLabel={removing.members > 0 ? 'Desactivar plan' : 'Quitar plan'}
          danger
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            const r = await api.removePlan(removing.id)
            toast.show(r.deactivated ? 'Plan desactivado: sus clientes lo conservan.' : 'Plan quitado.')
            reload()
          }}
        >
          {removing.members > 0
            ? `${removing.members} clientes lo tienen. Deja de ofrecerse a los nuevos, pero los que ya lo tienen no cambian.`
            : 'Nadie lo usa, así que se quita por completo.'}
        </Confirm>
      )}
    </>
  )
}

function PlanForm({ plan, onClose, onSaved }: { plan: Plan | null; onClose: () => void; onSaved: () => void }) {
  const branches = useLoad(api.branches, []).data?.filter((b) => b.active) ?? []
  const [name, setName] = useState(plan?.name ?? '')
  const [kind, setKind] = useState<PlanKind>(plan?.kind ?? 'individual')
  const [duration, setDuration] = useState<PlanDuration>(plan?.duration ?? 'MONTHLY')
  const [price, setPrice] = useState(plan ? String(plan.price) : '')
  const [hasOffer, setHasOffer] = useState(plan?.offerPrice != null)
  const [offerPrice, setOfferPrice] = useState(plan?.offerPrice != null ? String(plan.offerPrice) : '')
  const [offerUntil, setOfferUntil] = useState(plan?.offerUntil ? plan.offerUntil.slice(0, 10) : '')
  const [branchId, setBranchId] = useState(plan?.branchId ?? '')
  const [active, setActive] = useState(plan?.active ?? true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const offer = hasOffer ? parseColones(offerPrice) : null
    if (hasOffer && (offer == null || offer <= 0)) {
      setError('Escriba el precio de la oferta.')
      return
    }
    setBusy(true)
    setError(null)
    const body = {
      name: name.trim(),
      kind,
      duration,
      price: parseColones(price) ?? 0,
      offerPrice: offer,
      offerUntil: hasOffer && offerUntil ? offerUntil : null,
      branchId: branchId || null,
      active,
    }
    try {
      if (plan) await api.updatePlan(plan.id, body)
      else await api.createPlan(body)
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar.')
      setBusy(false)
    }
  }

  return (
    <Modal title={plan ? 'Editar plan' : 'Crear plan'} onClose={onClose} wide>
      <form onSubmit={submit} className="flex flex-col gap-6">
        <TextField label="Nombre del plan" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej.: Mensual" autoFocus />
        <div className="grid grid-cols-2 gap-6 max-md:grid-cols-1">
          <SelectField label="Tipo de membresía" value={kind} onChange={(e) => setKind(e.target.value as PlanKind)} hint="A quién cubre este plan.">
            {KINDS.map((k) => (
              <option key={k} value={k}>
                {KIND_LABEL[k]}
              </option>
            ))}
          </SelectField>
          <SelectField label="Duración" value={duration} onChange={(e) => setDuration(e.target.value as PlanDuration)} hint="Cada pago suma esta duración al “pagado hasta”.">
            {(Object.keys(DURATION_LABEL) as PlanDuration[]).map((d) => (
              <option key={d} value={d}>
                {DURATION_LABEL[d]}
              </option>
            ))}
          </SelectField>
        </div>
        <TextField label="Precio de referencia (₡)" inputMode="numeric" required value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Ej.: 25000" />

        <div className="rounded-xl border border-line p-4">
          <label className="flex items-center gap-3 text-lg">
            <input type="checkbox" className="h-6 w-6" checked={hasOffer} onChange={(e) => setHasOffer(e.target.checked)} />
            Oferta por tiempo limitado
          </label>
          {hasOffer && (
            <div className="mt-4 grid grid-cols-2 gap-6 max-md:grid-cols-1">
              <TextField
                label="Precio de oferta (₡)"
                inputMode="numeric"
                required
                value={offerPrice}
                onChange={(e) => setOfferPrice(e.target.value)}
                placeholder="Ej.: 19000"
              />
              <TextField
                label="Válida hasta"
                type="date"
                value={offerUntil}
                onChange={(e) => setOfferUntil(e.target.value)}
                hint="Opcional. Sin fecha, vale mientras el plan esté activo."
              />
            </div>
          )}
        </div>
        {branches.length > 1 && (
          <SelectField label="Gimnasio" value={branchId} onChange={(e) => setBranchId(e.target.value)}>
            <option value="">Todos los gimnasios</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </SelectField>
        )}
        {plan && (
          <label className="flex items-center gap-3 text-lg">
            <input type="checkbox" className="h-6 w-6" checked={active} onChange={(e) => setActive(e.target.checked)} />
            Plan activo (se ofrece a los clientes nuevos)
          </label>
        )}
        {error && <p className="text-xl font-bold text-late">{error}</p>}
        <div className="flex justify-end gap-3">
          <button type="button" className="btn" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Guardando…' : 'Guardar plan'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
