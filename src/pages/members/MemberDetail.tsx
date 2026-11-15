import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Check, Pencil, Trash2, UserPlus } from 'lucide-react'
import * as api from '../../lib/api'
import type { MemberDetail as Detail, MemberRow } from '../../lib/api'
import { useSession } from '../../data/session'
import { useSede } from '../../data/sede'
import { useToast } from '../../components/toast'
import { Confirm, ErrorBox, Loading, Modal, PageHeader, SelectField, StatusBadge, TextField, useLoad } from '../../components/ui'
import SearchBox, { matches } from '../../components/SearchBox'
import WaButton from '../../components/WaButton'
import { payReminder, waUrl } from '../../lib/whatsapp'
import PlanLimitModal, { overPlan, type PlanLimitInfo } from '../../components/PlanLimitModal'
import { colones, DURATION_LABEL, dueAfterPlanKey, dueText, longDate, PAY_METHODS, parseColones } from '../../lib/format'
import RoutineTab from './RoutineTab'
import MeasuresTab from '../measures/MeasuresTab'

type Tab = 'resumen' | 'pagos' | 'rutina' | 'avance' | 'medidas'

export default function MemberDetail() {
  const { id = '' } = useParams()
  const { can, gym } = useSession()
  const [params, setParams] = useSearchParams()
  const { data: m, error, loading, reload } = useLoad(() => api.member(id), [id])

  const tabs: Array<{ id: Tab; label: string; show: boolean }> = [
    { id: 'resumen', label: 'Resumen', show: true },
    { id: 'pagos', label: 'Pagos', show: can('payments') },
    { id: 'rutina', label: 'Rutina', show: can('routines') },
    { id: 'avance', label: 'Avance', show: true },
    { id: 'medidas', label: 'Medidas', show: can('measurements') },
  ]
  const visible = tabs.filter((t) => t.show)
  const tab = (visible.find((t) => t.id === params.get('tab'))?.id ?? 'resumen') as Tab

  if (loading && !m) return <Loading />
  if (error || !m) return <ErrorBox text={error ?? 'Cliente no encontrado'} onRetry={reload} />

  return (
    <>
      <PageHeader
        back={
          <Link to="/miembros" className="btn btn-ghost btn-sm -ml-3">
            <ArrowLeft size={14} aria-hidden />
            Clientes
          </Link>
        }
        title={m.fullName}
        subtitle={
          <span className="flex flex-wrap items-center gap-3">
            <StatusBadge status={m.status} />
            <span>{dueText(m.dueDate)}</span>
            {m.leaveDate && <span className="font-bold text-late">{m.active ? `Se da de baja el ${longDate(m.leaveDate)}` : 'Dado de baja'}</span>}
          </span>
        }
        action={
          <div className="flex flex-wrap gap-3">
            {m.phone && (
              <WaButton
                url={waUrl(m.phone, payReminder(gym?.name ?? '', m.fullName, m.status) ?? undefined)}
                label={`Escribir a ${m.fullName} por WhatsApp`}
                className="btn btn-wa btn-lg"
                iconSize={18}
              >
                Escribir por WhatsApp
              </WaButton>
            )}
            {can('members:write') && (
              <Link to={`/miembros/${m.id}/editar`} className="btn btn-primary btn-lg">
                <Pencil size={18} aria-hidden />
                Editar datos
              </Link>
            )}
          </div>
        }
      />

      <div className="tabs mb-8" role="tablist" aria-label="Secciones del cliente">
        {visible.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className="tab" onClick={() => setParams({ tab: t.id }, { replace: true })}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'resumen' && <Summary m={m} reload={reload} />}
      {tab === 'pagos' && <Payments m={m} reload={reload} />}
      {tab === 'rutina' && <RoutineTab memberId={m.id} onChange={reload} />}
      {tab === 'avance' && <ProgressTab memberId={m.id} />}
      {tab === 'medidas' && <MeasuresTab member={m} onMemberChange={reload} />}
    </>
  )
}

// ── Resumen ──────────────────────────────────────────────────────────────────

function Summary({ m, reload }: { m: Detail; reload: () => void }) {
  const { can } = useSession()
  const { branches } = useSede()
  const toast = useToast()
  const nav = useNavigate()
  const [ask, setAsk] = useState<'leave' | 'delete' | 'confirm' | null>(null)
  const [over, setOver] = useState<PlanLimitInfo | null>(null)

  const rows: Array<[string, string | null]> = [
    ['Correo', m.email],
    ['Cédula', m.idNumber ?? null],
    ['Gimnasio', m.branch?.name ?? null],
    ['Plan', m.plan ? `${m.plan.name} · ${DURATION_LABEL[m.plan.duration].toLowerCase()} · ${colones(m.plan.price)}` : null],
    ['Teléfono', m.phone ?? null],
    ['Fecha de nacimiento', m.birthDate ? longDate(m.birthDate, true) : null],
    ['Emergencia', [m.emergencyName, m.emergencyPhone].filter(Boolean).join(', ') || null],
    ['Cliente desde', longDate(m.startDate, true)],
    ['Pagado hasta', longDate(m.dueDate, true)],
    ['Usa la app', m.usesApp ? 'Sí' : 'Todavía no'],
    ['InBody', m.inbody ? `Sí, cada ${m.inbodyEveryWeeks ?? 4} semanas${m.goal ? ` · ${m.goal}` : ''}` : 'No'],
  ]

  return (
    <div className="flex flex-col gap-6">
      <section className="panel p-7 max-md:p-5">
        <dl className="grid grid-cols-[max-content_1fr] gap-x-8 gap-y-4 max-md:grid-cols-1 max-md:gap-y-1">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-ink-2 max-md:mt-3">{k}</dt>
              <dd className={`m-0 font-bold ${v ? '' : 'text-ink-3'}`}>{v ?? 'Sin dato'}</dd>
            </div>
          ))}
        </dl>
        {m.reviewNotes && (
          <div className="review-box">
            <strong>Por revisar</strong>
            <p>{m.reviewNotes}.</p>
            <span>Todavía no cuenta como cliente ni sale en el export. Corrija los datos con “Editar”, o confírmelo si ya está bien.</span>
            {can('members:write') && (
              <div className="mt-4 flex flex-wrap gap-3">
                <button className="btn btn-primary btn-sm" onClick={() => setAsk('confirm')}>
                  <Check size={15} aria-hidden />
                  Confirmar como cliente
                </button>
                <Link to={`/miembros/${m.id}/editar`} className="btn btn-sm">
                  <Pencil size={14} aria-hidden />
                  Editar datos
                </Link>
              </div>
            )}
          </div>
        )}
        {m.notes && (
          <div className="mt-6 rounded-2xl bg-sunk p-5">
            <div className="mb-1 text-sm font-bold text-ink-2">Notas del entrenador</div>
            <p className="m-0 whitespace-pre-wrap">{m.notes}</p>
          </div>
        )}
      </section>

      {(m.plan?.kind === 'pareja' || m.plan?.kind === 'familiar') && <GroupSection m={m} reload={reload} />}

      {can('members:write') && (
        <section className="flex flex-wrap items-center gap-3">
          {!m.leaveDate && (
            <button className="btn btn-danger" onClick={() => setAsk('leave')}>
              Dar de baja al fin de mes
            </button>
          )}
          {m.leaveDate && m.active && (
            <button
              className="btn"
              onClick={async () => {
                await api.cancelLeave(m.id)
                toast.show('Se canceló la baja.')
                reload()
              }}
            >
              Cancelar la baja
            </button>
          )}
          {m.canDelete && can('members:delete') && (
            <button className="btn btn-danger" onClick={() => setAsk('delete')}>
              Eliminar cliente
            </button>
          )}
        </section>
      )}

      {ask === 'confirm' && (
        <Confirm
          title={`¿${m.fullName} es cliente?`}
          confirmLabel="Sí, es cliente"
          onClose={() => setAsk(null)}
          onConfirm={async () => {
            await api.confirmMember(m.id)
            toast.show(`${m.fullName} quedó confirmado como cliente.`)
            reload()
            // Ahora es un cliente activo: si con esto la sede pasa de su plan, avisamos.
            const branch = branches.find((b) => b.id === m.branchId)
            if (branch) {
              try {
                const h = await api.home(m.branchId)
                const info = overPlan(branch, h.total)
                if (info) setOver(info)
              } catch {
                /* si falla el conteo, no molestamos */
              }
            }
          }}
        >
          Dejará de estar “por revisar”: empezará a contar como cliente y saldrá en el export. Esto no cambia sus datos.
        </Confirm>
      )}
      {ask === 'leave' && (
        <Confirm
          title={`¿Dar de baja a ${m.fullName}?`}
          confirmLabel="Dar de baja al fin de mes"
          danger
          onClose={() => setAsk(null)}
          onConfirm={async () => {
            const r = await api.scheduleLeave(m.id)
            toast.show(`Se dará de baja el ${longDate(r.leaveDate)}.`, {
              undo: async () => {
                await api.cancelLeave(m.id)
                reload()
              },
            })
            reload()
          }}
        >
          Sigue siendo cliente hasta el último día de este mes. Después se puede eliminar. Mientras tanto, la baja se puede
          cancelar.
        </Confirm>
      )}
      {ask === 'delete' && (
        <Confirm
          title={`¿Eliminar a ${m.fullName}?`}
          confirmLabel="Eliminar cliente"
          danger
          onClose={() => setAsk(null)}
          onConfirm={async () => {
            await api.deleteMember(m.id)
            toast.show(`${m.fullName} fue eliminado.`, {
              undo: async () => {
                await api.restoreMember(m.id)
                nav(`/miembros/${m.id}`)
              },
            })
            nav('/miembros?filtro=left')
          }}
        >
          Ya no aparecerá en ninguna lista.
        </Confirm>
      )}
      {over && <PlanLimitModal info={over} onClose={() => setOver(null)} />}
    </div>
  )
}

// ── Integrantes del plan (pareja / familiar) ─────────────────────────────────

function GroupSection({ m, reload }: { m: Detail; reload: () => void }) {
  const { can } = useSession()
  const toast = useToast()
  const [adding, setAdding] = useState(false)
  const editable = can('members:write')
  const kind = m.plan!.kind
  const title = kind === 'pareja' ? 'Integrantes del plan (en pareja)' : 'Integrantes del plan (familiar)'
  // "Pareja" = el titular + 1. "Familiar" = sin tope.
  const full = kind === 'pareja' && m.group.length >= 1

  const remove = async (id: string, name: string) => {
    try {
      await api.unlinkGroupMember(m.id, id)
      toast.show(`${name} salió del plan.`)
      reload()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo quitar.')
    }
  }

  return (
    <section className="panel p-7 max-md:p-5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl">{title}</h2>
        {editable && !full && (
          <button className="btn btn-sm" onClick={() => setAdding(true)}>
            <UserPlus size={16} aria-hidden />
            Agregar integrante
          </button>
        )}
      </div>
      {m.group.length === 0 ? (
        <p className="m-0 text-ink-2">
          Este plan cubre a {kind === 'pareja' ? 'dos personas' : 'una familia'}. Agregue{' '}
          {kind === 'pareja' ? 'a la otra persona' : 'a los integrantes'} para tenerlos juntos.
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {m.group.map((g) => (
            <li key={g.id} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <Link to={`/miembros/${g.id}`} className="font-bold text-ink">
                  {g.fullName}
                </Link>
                {g.planName && <span className="ml-2 text-sm text-ink-3">{g.planName}</span>}
              </div>
              {editable && (
                <button className="btn btn-sm btn-ghost" onClick={() => remove(g.id, g.fullName)} aria-label={`Quitar a ${g.fullName}`}>
                  <Trash2 size={15} aria-hidden />
                  Quitar
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {adding && (
        <AddMemberModal
          member={m}
          onClose={() => setAdding(false)}
          onAdded={() => {
            setAdding(false)
            toast.show('Integrante agregado.')
            reload()
          }}
        />
      )}
    </section>
  )
}

function AddMemberModal({ member, onClose, onAdded }: { member: Detail; onClose: () => void; onAdded: () => void }) {
  const toast = useToast()
  const { data, loading } = useLoad(() => api.members('all', '', member.branchId ?? undefined), [member.branchId])
  const [q, setQ] = useState('')
  const [confirm, setConfirm] = useState<MemberRow | null>(null)
  const [busy, setBusy] = useState(false)
  const exclude = new Set([member.id, ...member.group.map((g) => g.id)])
  const list = (data ?? []).filter((r) => !exclude.has(r.id) && matches(q, r.fullName, r.email)).slice(0, 40)
  const groupPlan = member.plan?.name ?? 'el plan del grupo'

  const link = async () => {
    if (!confirm) return
    setBusy(true)
    try {
      await api.linkGroupMember(member.id, confirm.id)
      onAdded()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo agregar.')
      setBusy(false)
      setConfirm(null)
    }
  }

  return (
    <Modal title="Agregar integrante" onClose={onClose} wide>
      <div className="flex flex-col gap-4">
        <p className="m-0 text-ink-2">
          Elija al cliente que comparte este plan. Al agregarlo, se le cambia su plan a <strong className="text-ink">{groupPlan}</strong>.
        </p>
        <SearchBox value={q} onChange={setQ} placeholder="Buscar cliente por nombre o correo" />
        {loading && !data && <Loading />}
        {data && list.length === 0 && <p className="panel m-0 p-5 text-ink-2">Ningún cliente coincide.</p>}
        {list.length > 0 && (
          <ul className="divide-y divide-line rounded-xl border border-line">
            {list.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 p-3">
                <div className="min-w-0">
                  <div className="font-bold text-ink">{r.fullName}</div>
                  <div className="text-sm text-ink-3">
                    {r.email} · Plan hoy: {r.plan?.name ?? 'sin plan'}
                  </div>
                </div>
                <button className="btn btn-primary btn-sm" onClick={() => setConfirm(r)}>
                  Agregar
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {confirm && (
        <Confirm
          title={`¿Agregar a ${confirm.fullName}?`}
          confirmLabel={busy ? 'Agregando…' : 'Sí, agregar y cambiar su plan'}
          onClose={() => !busy && setConfirm(null)}
          onConfirm={link}
        >
          {confirm.plan && confirm.plan.id !== member.plan?.id
            ? `${confirm.fullName} tiene hoy el plan ${confirm.plan.name}. Al agregarlo al grupo, su plan pasa a ${groupPlan}.`
            : `A ${confirm.fullName} se le asigna el plan ${groupPlan}.`}
        </Confirm>
      )}
    </Modal>
  )
}

// ── Pagos ────────────────────────────────────────────────────────────────────

function Payments({ m, reload }: { m: Detail; reload: () => void }) {
  const toast = useToast()
  const [ask, setAsk] = useState(false)
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState('')
  const [password, setPassword] = useState('')
  const { gym } = useSession()
  const next = m.plan ? dueAfterPlanKey(m.dueDate, m.plan.duration) : dueAfterPlanKey(m.dueDate, 'MONTHLY')
  const openPay = () => {
    setAmount(m.plan ? String(m.plan.price) : '')
    setMethod('')
    setPassword('')
    setAsk(true)
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="panel flex flex-wrap items-center justify-between gap-6 p-7 max-md:p-5">
        <div>
          <div className="text-ink-2">Pagado hasta</div>
          <div className="text-2xl font-bold">{longDate(m.dueDate, true)}</div>
          <div className="mt-2">
            <StatusBadge status={m.status} />
          </div>
        </div>
        {gym?.role === 'TRAINER' ? (
          <p className="m-0 max-w-xs text-sm text-ink-2">Solo el jefe o un gerente puede confirmar pagos.</p>
        ) : (
          <button className="btn btn-primary" onClick={openPay}>
            <Check size={15} aria-hidden />
            Marcar como pagado
          </button>
        )}
      </section>

      <section>
        <h2 className="mb-4">Historial</h2>
        {m.payments.length === 0 ? (
          <p className="text-ink-2">Todavía no hay pagos marcados en el panel.</p>
        ) : (
          <ul className="panel m-0 list-none overflow-hidden p-0">
            {m.payments.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-4 first:border-t-0">
                <span className="font-bold">Pagó el {longDate(p.paidAt.slice(0, 10), true)}</span>
                <span className="text-ink-2">
                  Cubre hasta el {longDate(p.newDueDate, true)}
                </span>
                <span className="ml-auto font-bold tabular-nums">
                  {colones(p.amount)}
                  {p.method && <span className="font-normal text-ink-2"> · {p.method}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {ask && (
        <Confirm
          title={`¿${m.fullName} pagó${m.plan ? ` el plan ${m.plan.name}` : ' la mensualidad'}?`}
          confirmLabel="Marcar como pagado"
          onClose={() => setAsk(false)}
          onConfirm={async () => {
            const r = await api.markPaid(m.id, password, parseColones(amount), method || null)
            // Un minuto para deshacer, que es lo que acepta el servidor.
            toast.show(`Listo. Pagado hasta el ${longDate(r.dueDate)}.`, {
              ms: 60_000,
              undo: async () => {
                await api.undoPayment(r.paymentId)
                reload()
              },
            })
            reload()
          }}
        >
          <p className="mb-4">
            Queda pagado hasta el <strong className="text-ink">{longDate(next, true)}</strong>.{!m.plan && ' Aún no tiene plan: se suma un mes.'}
          </p>
          <TextField
            label="Monto cobrado (₡)"
            inputMode="numeric"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Ej.: 25000"
            hint={m.plan ? 'Es el precio del plan; solo de referencia.' : 'Elija un plan para el cliente y se llena solo.'}
          />
          <SelectField label="Forma de pago (opcional)" value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="">Sin indicar</option>
            {PAY_METHODS.map((x) => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </SelectField>
          <TextField
            label="Contraseña del gerente o del jefe"
            type="password"
            autoComplete="off"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            hint="Por seguridad, un pago solo se confirma con la contraseña del jefe o de un gerente."
          />
        </Confirm>
      )}
    </div>
  )
}

// ── Avance ───────────────────────────────────────────────────────────────────

function ProgressTab({ memberId }: { memberId: string }) {
  const { data, error, loading } = useLoad(() => api.memberProgress(memberId), [memberId])
  if (loading) return <Loading />
  if (error || !data) return <ErrorBox text={error ?? 'No se pudo cargar.'} />

  if (!data.usesApp) {
    return (
      <section className="panel p-7">
        <h2>Todavía no usa la app</h2>
        <p className="mt-2 max-w-prose text-ink-2">
          Cuando se registre en Recallyah con el mismo correo, aquí verá los días que entrenó y las rutinas que completó.
        </p>
      </section>
    )
  }
  if (!data.connected) {
    return (
      <section className="panel p-7">
        <h2>Ya usa la app</h2>
        <p className="mt-2 max-w-prose text-ink-2">
          Muy pronto verá aquí los días que entrenó y las rutinas del gimnasio que completó. Solo se muestra lo que hace con
          las rutinas del gimnasio; sus hábitos personales son privados.
        </p>
      </section>
    )
  }
  return (
    <section className="grid grid-cols-2 gap-5 max-md:grid-cols-1">
      <div className="panel p-7">
        <div className="text-3xl font-bold">{data.daysTrained}</div>
        <div className="mt-2 text-lg font-bold">Días entrenados</div>
      </div>
      <div className="panel p-7">
        <div className="text-3xl font-bold">{data.routinesCompleted}</div>
        <div className="mt-2 text-lg font-bold">Rutinas completadas</div>
      </div>
    </section>
  )
}
