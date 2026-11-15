import { useEffect, useState } from 'react'
import type { FormEvent, KeyboardEvent, ReactNode } from 'react'
import { HeartPulse, LifeBuoy, UserRound, WalletCards } from 'lucide-react'
import * as api from '../../lib/api'
import type { MemberInput } from '../../lib/api'
import DateField from '../../components/DateField'
import { useToast } from '../../components/toast'
import { Loading, FormPage, Modal, SelectField, TextArea, TextField, useLoad } from '../../components/ui'
import { addMonthsKey, colones, DURATION_LABEL, dueAfterPlanKey, longDate, todayKey } from '../../lib/format'

const EMPTY: MemberInput = {
  fullName: '',
  email: '',
  phone: '',
  idNumber: '',
  branchId: '',
  planId: '',
  birthDate: '',
  emergencyName: '',
  emergencyPhone: '',
  startDate: todayKey(),
  dueDate: addMonthsKey(todayKey(), 1),
  notes: '',
  inbody: false,
  inbodyEveryWeeks: 4,
  goal: '',
  heightCm: null,
}

const STEPS = [
  { title: 'Datos', icon: UserRound, color: 'azul', ask: 'Datos del cliente', sub: 'Lo básico para registrarlo. Solo el nombre y el correo son obligatorios.' },
  { title: 'Mensualidad', icon: WalletCards, color: 'verde', ask: 'Mensualidad', sub: 'Elija su plan y hasta cuándo está pagado.' },
  { title: 'Emergencia', icon: LifeBuoy, color: 'coral', ask: 'En caso de emergencia', sub: 'A quién llamar si pasa algo. Es opcional.' },
  { title: 'InBody', icon: HeartPulse, color: 'dorado', ask: 'Mediciones InBody', sub: 'Con esto se lleva su avance y se avisa cuándo le toca medirse.' },
] as const

const GOALS = ['Bajar de peso', 'Ganar músculo', 'Tonificar', 'Mejorar la salud', 'Rendimiento deportivo', 'Rehabilitación']
const EVERY = [2, 4, 6, 8, 12]
const decimal = (v: string) => {
  const n = Number(v.replace(',', '.'))
  return v.trim() && Number.isFinite(n) ? n : null
}

/** Agregar o editar un cliente: cuatro pasos cortos en una ventana, sin desplazarse. */
export default function MemberWizard({ id, onClose, onSaved }: { id?: string; onClose: () => void; onSaved: (id: string) => void }) {
  const toast = useToast()
  const [step, setStep] = useState(0)
  const [reached, setReached] = useState(0)
  const [form, setForm] = useState<MemberInput | null>(id ? null : EMPTY)
  const [dueTouched, setDueTouched] = useState(Boolean(id))
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmSede, setConfirmSede] = useState(false)
  const [first, setFirst] = useState({ weight: '', fat: '', muscle: '', visceral: '' })
  const plans = useLoad(api.plans, []).data?.filter((p) => p.active) ?? []
  const branches = useLoad(api.branches, []).data?.filter((b) => b.active) ?? []

  useEffect(() => {
    if (!id) return
    api
      .member(id)
      .then((m) =>
        setForm({
          fullName: m.fullName,
          email: m.email,
          phone: m.phone ?? '',
          idNumber: m.idNumber ?? '',
          branchId: m.branchId ?? '',
          planId: m.planId ?? '',
          birthDate: m.birthDate ?? '',
          emergencyName: m.emergencyName ?? '',
          emergencyPhone: m.emergencyPhone ?? '',
          startDate: m.startDate,
          dueDate: m.dueDate,
          notes: m.notes ?? '',
          inbody: m.inbody ?? false,
          inbodyEveryWeeks: m.inbodyEveryWeeks ?? 4,
          goal: m.goal ?? '',
          heightCm: m.heightCm ?? null,
        }),
      )
      .catch((e) => setError(e.message))
  }, [id])

  const title = id ? 'Editar cliente' : 'Agregar cliente'
  if (!form)
    return (
      <FormPage title={title} onClose={onClose}>
        {error ? <p className="font-bold text-late">{error}</p> : <Loading />}
      </FormPage>
    )

  const set = (k: keyof MemberInput) => (e: { target: { value: string } }) => {
    const value = e.target.value
    setForm((f) => {
      if (!f) return f
      const next = { ...f, [k]: value }
      // Al cambiar el inicio o el plan, el vencimiento sigue la duración del plan
      // (un mes si no hay plan), salvo que lo hayan puesto a mano.
      if ((k === 'startDate' || k === 'planId') && !dueTouched && next.startDate) {
        const plan = plans.find((p) => p.id === next.planId)
        next.dueDate = plan ? dueAfterPlanKey(next.startDate, plan.duration) : addMonthsKey(next.startDate, 1)
      }
      return next
    })
    if (k === 'dueDate') setDueTouched(true)
    if (k === 'planId') setError(null)
  }

  const last = step === STEPS.length - 1
  const go = (i: number) => {
    setStep(i)
    setReached((r) => Math.max(r, i))
  }

  // Enter dentro de un input/select pasa al siguiente campo del paso actual
  // (como Tab); solo al llegar al último campo sigue de largo y envía el
  // formulario (que avanza de sección o guarda, según `submit`).
  const onEnter = (e: KeyboardEvent<HTMLFormElement>) => {
    if (e.key !== 'Enter') return
    const target = e.target
    if (!(target instanceof HTMLInputElement) && !(target instanceof HTMLSelectElement)) return
    const fields = Array.from(e.currentTarget.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select')).filter(
      (el) => !el.disabled && el.offsetParent !== null,
    )
    const next = fields[fields.indexOf(target) + 1]
    if (next) {
      e.preventDefault()
      next.focus()
    }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (plans.length > 0 && !form.planId && (step === 1 || last)) {
      go(1)
      setError('Debe elegir un plan.')
      return
    }
    // El objetivo es obligatorio para quien se mide: sin él, Recallyah no puede
    // comparar el progreso contra nada cuando llegue la medición.
    if (form.inbody && !form.goal && (step === 3 || last)) {
      go(3)
      setError('Elija el objetivo del cliente: es obligatorio cuando se hace mediciones InBody.')
      return
    }
    if (!last) return go(step + 1)
    if (!id && branches.length > 1 && !confirmSede) return setConfirmSede(true)
    await doSave()
  }

  const doSave = async () => {
    if (!form) return
    setBusy(true)
    setError(null)
    const body: MemberInput = {
      ...form,
      birthDate: form.birthDate || null,
      phone: form.phone || null,
      idNumber: form.idNumber || null,
      branchId: form.branchId || null,
      planId: form.planId || null,
      emergencyName: form.emergencyName || null,
      emergencyPhone: form.emergencyPhone || null,
      notes: form.notes || null,
      goal: form.goal || null,
    }
    const f = { weightKg: decimal(first.weight), bodyFatPct: decimal(first.fat), muscleMassKg: decimal(first.muscle), visceralFat: decimal(first.visceral) }
    if (!id && form.inbody && Object.values(f).some((v) => v !== null)) body.firstMeasurement = f
    try {
      if (id) {
        await api.updateMember(id, body)
        toast.show('Cambios guardados.')
        onSaved(id)
      } else {
        const r = await api.createMember(body)
        toast.show(`${form.fullName.split(' ')[0]} ya es cliente.`)
        onSaved(r.id)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar.')
      setBusy(false)
    }
  }

  const cur = STEPS[step]
  const Icon = cur.icon
  const plan = plans.find((p) => p.id === form.planId)
  const field = (children: ReactNode) => <div className="grid grid-cols-2 items-start gap-4 max-md:grid-cols-1">{children}</div>

  return (
    <FormPage title={title} onClose={onClose}>
      {confirmSede && (
        <Modal title="Confirme el gimnasio" onClose={() => setConfirmSede(false)}>
          <p className="mb-6 text-ink-2">
            Va a crear este cliente en <strong>{branches.find((b) => b.id === form.branchId)?.name ?? 'Todos los gimnasios'}</strong>. ¿Es correcto?
          </p>
          {error && <p className="mb-4 font-bold text-late">{error}</p>}
          <div className="flex flex-wrap justify-end gap-3">
            <button className="btn" onClick={() => setConfirmSede(false)} disabled={busy}>
              Cancelar
            </button>
            <button className="btn btn-primary" onClick={doSave} disabled={busy}>
              {busy ? 'Guardando…' : 'Sí, crear aquí'}
            </button>
          </div>
        </Modal>
      )}
      <form onSubmit={submit} onKeyDown={onEnter} className="flex flex-col gap-4">
        <ol className="wiz-steps" aria-label="Pasos">
          {STEPS.map((s, i) => (
            <li key={s.title} className={i === step ? 'is-now' : i < step ? 'is-done' : ''} aria-current={i === step ? 'step' : undefined}>
              <button type="button" className="wz-step" disabled={!id && i > reached} onClick={() => setStep(i)}>
                <span>{i + 1}</span>
                {s.title}
              </button>
            </li>
          ))}
        </ol>

        <div className="wz-head" style={{ '--mc': `var(--c-${cur.color})` } as React.CSSProperties}>
          <span className="wz-icon" aria-hidden>
            <Icon size={22} />
          </span>
          <div>
            <p className="wz-title">{cur.ask}</p>
            <p className="wz-sub">{cur.sub}</p>
          </div>
        </div>

        {step === 0 && (
          <>
            {field(
              <>
                <TextField label="Nombre completo" required value={form.fullName} onChange={set('fullName')} autoFocus={!id} autoComplete="off" />
                <TextField label="Correo" type="email" required value={form.email} onChange={set('email')} hint="Con él se le activa el Pro gratis en la app." autoComplete="off" />
                <TextField label="Teléfono" type="tel" value={form.phone ?? ''} onChange={set('phone')} autoComplete="off" />
                <TextField label="Cédula" value={form.idNumber ?? ''} onChange={set('idNumber')} autoComplete="off" inputMode="numeric" />
              </>,
            )}
            <div className="max-w-xs">
              <DateField label="Fecha de nacimiento" value={form.birthDate ?? ''} onChange={set('birthDate')} max={todayKey()} />
            </div>
          </>
        )}

        {step === 1 && (
          <>
            {field(
              <>
                <SelectField
                  label="Plan"
                  required={plans.length > 0}
                  value={form.planId ?? ''}
                  onChange={set('planId')}
                  hint={plans.length === 0 ? 'Todavía no hay planes: créelos en Planes.' : undefined}
                >
                  {plans.length === 0 && <option value="">Sin plan</option>}
                  {plans.length > 0 && !form.planId && <option value="">Elija un plan…</option>}
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {DURATION_LABEL[p.duration].toLowerCase()} · {colones(p.price)}
                    </option>
                  ))}
                </SelectField>
                {branches.length > 1 ? (
                  <SelectField label="Gimnasio" value={form.branchId ?? ''} onChange={set('branchId')}>
                    <option value="">Gimnasio principal</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </SelectField>
                ) : (
                  <span />
                )}
                <DateField label="Empieza el" required value={form.startDate} onChange={set('startDate')} />
                <DateField label="Pagado hasta el" required value={form.dueDate} onChange={set('dueDate')} min={form.startDate} />
              </>,
            )}
            <p className="wz-note">
              {plan ? `${plan.name}: ` : 'Sin plan: '}
              queda al día hasta el <strong>{longDate(form.dueDate, true)}</strong>. Se llena solo según el plan; puede cambiarlo.
            </p>
          </>
        )}

        {step === 2 && (
          <>
            {field(
              <>
                <TextField label="Nombre" value={form.emergencyName ?? ''} onChange={set('emergencyName')} autoComplete="off" autoFocus />
                <TextField label="Teléfono" type="tel" value={form.emergencyPhone ?? ''} onChange={set('emergencyPhone')} autoComplete="off" />
              </>,
            )}
            <TextArea label="Notas del entrenador" rows={3} value={form.notes ?? ''} onChange={set('notes')} placeholder="Ej.: le duele la rodilla izquierda" />
          </>
        )}

        {step === 3 && (
          <>
            {/* Objetivo: SIEMPRE, aunque el cliente no se mida al inicio. Recallyah
                compara el progreso contra el objetivo cuando llegue la medición,
                así que hay que capturarlo igual (pedido de Oscar). */}
            <SelectField label="Objetivo" value={form.goal ?? ''} onChange={set('goal')}>
              <option value="">Sin indicar</option>
              {GOALS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </SelectField>
            <div>
              <p className="mb-2 font-bold">¿El cliente se hace mediciones InBody?</p>
              <div className="flex gap-2" role="group" aria-label="Se hace mediciones InBody">
                {[true, false].map((v) => (
                  <button key={String(v)} type="button" className="wiz-chip" aria-pressed={Boolean(form.inbody) === v} onClick={() => setForm((f0) => (f0 ? { ...f0, inbody: v } : f0))}>
                    {v ? 'Sí' : 'No'}
                  </button>
                ))}
              </div>
            </div>
            {form.inbody && (
              <>
                <div className="grid grid-cols-2 items-start gap-4 max-md:grid-cols-1">
                  <SelectField label="Cada cuánto se mide" value={String(form.inbodyEveryWeeks ?? 4)} onChange={(e) => setForm((f0) => (f0 ? { ...f0, inbodyEveryWeeks: Number(e.target.value) } : f0))}>
                    {EVERY.map((n) => (
                      <option key={n} value={n}>
                        Cada {n} semanas
                      </option>
                    ))}
                  </SelectField>
                  <TextField
                    label="Estatura (cm)"
                    inputMode="numeric"
                    value={form.heightCm ?? ''}
                    onChange={(e) => setForm((f0) => (f0 ? { ...f0, heightCm: Number(e.target.value.replace(/\D/g, '')) || null } : f0))}
                    placeholder="170"
                  />
                </div>
                {!id && (
                  <>
                    <p className="wz-note !mt-1">Primera medición (opcional). Las siguientes se agregan en la ficha del cliente.</p>
                    <div className="grid grid-cols-4 items-start gap-4 max-md:grid-cols-2">
                      <TextField label="Peso (kg)" inputMode="decimal" value={first.weight} onChange={(e) => setFirst({ ...first, weight: e.target.value })} placeholder="78.5" />
                      <TextField label="Grasa (%)" inputMode="decimal" value={first.fat} onChange={(e) => setFirst({ ...first, fat: e.target.value })} placeholder="22" />
                      <TextField label="Músculo (kg)" inputMode="decimal" value={first.muscle} onChange={(e) => setFirst({ ...first, muscle: e.target.value })} placeholder="32" />
                      <TextField label="Grasa visceral" inputMode="decimal" value={first.visceral} onChange={(e) => setFirst({ ...first, visceral: e.target.value })} placeholder="8" />
                    </div>
                  </>
                )}
              </>
            )}
          </>
        )}

        {error && (
          <p className="m-0 font-bold text-late" role="alert">
            {error}
          </p>
        )}
        <div className="wz-foot">
          {step > 0 ? (
            <button type="button" className="btn" onClick={() => setStep(step - 1)} disabled={busy}>
              Atrás
            </button>
          ) : (
            <button type="button" className="btn" onClick={onClose}>
              Cancelar
            </button>
          )}
          <button className="btn btn-primary" disabled={busy}>
            {last ? (busy ? 'Guardando…' : id ? 'Guardar cambios' : 'Agregar cliente') : 'Siguiente'}
          </button>
        </div>
      </form>
    </FormPage>
  )
}
