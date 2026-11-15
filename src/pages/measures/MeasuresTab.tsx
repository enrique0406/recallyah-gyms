import { useEffect, useState } from 'react'
import DateField from '../../components/DateField'
import type { FormEvent, KeyboardEvent } from 'react'
import { AlertTriangle, BarChart3, CalendarClock, CheckCircle2, Plus, Trash2 } from 'lucide-react'
import * as api from '../../lib/api'
import type { Answer, Measurement, MeasurementInput, MemberDetail, MemberInput } from '../../lib/api'
import { useToast } from '../../components/toast'
import { ErrorBox, Loading, Modal, SelectField, TextArea, TextField, useLoad } from '../../components/ui'
import TrendChart from '../../components/TrendChart'
import { addDaysKey, daysUntil, longDate, todayKey } from '../../lib/format'

// Mismos objetivos que el alta del cliente (MemberWizard).
const GOALS = ['Bajar de peso', 'Ganar músculo', 'Tonificar', 'Mejorar la salud', 'Rendimiento deportivo', 'Rehabilitación']

// MemberDetail → MemberInput (lo que espera el PUT) para fijar el objetivo sin
// tocar el resto de los datos del cliente.
export function memberToInput(m: MemberDetail): MemberInput {
  return {
    fullName: m.fullName,
    email: m.email,
    phone: m.phone,
    idNumber: m.idNumber,
    birthDate: m.birthDate,
    emergencyName: m.emergencyName,
    emergencyPhone: m.emergencyPhone,
    branchId: m.branchId,
    planId: m.planId,
    startDate: m.startDate,
    dueDate: m.dueDate,
    notes: m.notes,
    inbody: m.inbody,
    inbodyEveryWeeks: m.inbodyEveryWeeks,
    goal: m.goal,
    heightCm: m.heightCm,
  }
}

/** Pestaña "Medidas" del cliente: cuestionario inicial + mediciones InBody. */
export default function MeasuresTab({ member, onMemberChange, simple }: { member: MemberDetail; onMemberChange: () => void; simple?: boolean }) {
  const memberId = member.id
  const toast = useToast()
  const ms = useLoad(() => api.measurements(memberId), [memberId])
  const [adding, setAdding] = useState(false)

  const series = (k: 'weightKg' | 'bodyFatPct') =>
    (ms.data ?? []).filter((m) => m[k] !== null).map((m) => ({ date: m.date, value: m[k] as number }))

  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2>Mediciones InBody</h2>
          <button className="btn btn-primary" onClick={() => setAdding(true)}>
            <Plus size={17} aria-hidden />
            Nueva medición
          </button>
        </div>

        {ms.data && <NextReview member={member} rows={ms.data} onChange={onMemberChange} />}

        {ms.loading && !ms.data && <Loading />}
        {ms.error && <ErrorBox text={ms.error} onRetry={ms.reload} />}
        {ms.data && ms.data.length === 0 && <p className="text-ink-2">Todavía no hay mediciones. Anote la primera con “Nueva medición”.</p>}

        {ms.data && ms.data.length > 0 && (
          <>
            <div className="grid grid-cols-2 gap-5 max-lg:grid-cols-1">
              {series('weightKg').length > 0 && <TrendChart title="Peso" unit="kg" points={series('weightKg')} />}
              {series('bodyFatPct').length > 0 && <TrendChart title="Grasa corporal" unit="%" points={series('bodyFatPct')} />}
            </div>
            <ResumenAvance goal={member.goal ?? null} rows={ms.data} />
            <History
              rows={ms.data}
              onDelete={async (m) => {
                await api.deleteMeasurement(m.id)
                ms.reload()
                toast.show('Medición borrada.', {
                  undo: async () => {
                    await api.restoreMeasurement(m.id)
                    ms.reload()
                  },
                })
              }}
            />
          </>
        )}
      </section>

      {!simple && <Questionnaire memberId={memberId} />}

      {adding && (
        <NewMeasurement
          member={member}
          marked={(ms.data ?? []).map((m) => m.date)}
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false)
            toast.show('Medición guardada.')
            ms.reload()
            onMemberChange()
          }}
        />
      )}
    </div>
  )
}

// Columnas de la medición, en un solo lugar para la tabla (escritorio) y las
// tarjetas (celular): así no se repiten etiquetas ni unidades.
const COLS: Array<{ label: string; get: (m: Measurement) => number | null; unit: string }> = [
  { label: 'Peso', get: (m) => m.weightKg, unit: ' kg' },
  { label: '% grasa', get: (m) => m.bodyFatPct, unit: ' %' },
  { label: 'Músculo', get: (m) => m.muscleMassKg, unit: ' kg' },
  { label: 'IMC', get: (m) => m.bmi, unit: '' },
  { label: 'Grasa visceral', get: (m) => m.visceralFat, unit: '' },
]

function History({ rows, onDelete }: { rows: Measurement[]; onDelete: (m: Measurement) => void }) {
  const val = (v: number | null, unit = '') => (v === null ? '—' : `${v.toLocaleString('es')}${unit}`)
  const recientes = [...rows].reverse()
  const borrar = (m: Measurement) => (
    <button className="btn btn-ghost btn-sm px-2" aria-label={`Borrar medición del ${longDate(m.date)}`} title="Borrar" onClick={() => onDelete(m)}>
      <Trash2 size={15} />
    </button>
  )
  return (
    <>
      {/* Celular: una tarjeta por medición, con solo lo que se anotó. */}
      <div className="flex flex-col gap-3 md:hidden">
        {recientes.map((m) => {
          const anotadas = COLS.filter((c) => c.get(m) !== null)
          return (
            <div key={m.id} className="panel p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold">{longDate(m.date, true)}</span>
                {borrar(m)}
              </div>
              {anotadas.length > 0 && (
                <dl className="mt-2 grid grid-cols-2 gap-x-5 gap-y-1 text-sm">
                  {anotadas.map((c) => (
                    <div key={c.label} className="flex items-baseline justify-between gap-2">
                      <dt className="text-ink-2">{c.label}</dt>
                      <dd className="m-0 font-bold tabular-nums">{val(c.get(m), c.unit)}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {m.notes && <p className="mt-2 text-sm text-ink-2">{m.notes}</p>}
            </div>
          )
        })}
      </div>

      {/* Escritorio: tabla completa. */}
      <div className="panel hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">Historial de mediciones</caption>
          <thead>
            <tr className="text-sm text-ink-2">
              {['Fecha', ...COLS.map((c) => c.label), 'Notas', ''].map((h) => (
                <th key={h} className="whitespace-nowrap border-b border-line px-4 py-3 font-bold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {recientes.map((m) => (
              <tr key={m.id} className="border-t border-line first:border-t-0">
                <td className="whitespace-nowrap px-4 py-3 font-bold">{longDate(m.date, true)}</td>
                {COLS.map((c) => (
                  <td key={c.label} className="whitespace-nowrap px-4 py-3">
                    {c.get(m) === null ? <span className="text-ink-3">—</span> : val(c.get(m), c.unit)}
                  </td>
                ))}
                <td className="max-w-[240px] px-4 py-3 text-ink-2">{m.notes}</td>
                <td className="px-2 py-1 text-right">{borrar(m)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

// Resumen del avance en lenguaje simple, para que CUALQUIER entrenador lo
// entienda de un vistazo: qué pasó (bajó/subió) y si va bien o mal respecto al
// objetivo del cliente. Compara la primera medición disponible contra la última.
type Delta = { diff: number }
function ResumenAvance({ goal, rows }: { goal: string | null; rows: Measurement[] }) {
  const fmt = (v: number) => v.toLocaleString('es', { maximumFractionDigits: 1 })
  const deltaOf = (pick: (m: Measurement) => number | null): Delta | null => {
    const vals = rows.map(pick).filter((v): v is number => v !== null)
    if (vals.length < 2) return null
    return { diff: Math.round((vals[vals.length - 1] - vals[0]) * 10) / 10 }
  }
  const peso = deltaOf((m) => m.weightKg)
  const grasa = deltaOf((m) => m.bodyFatPct)
  const musculo = deltaOf((m) => m.muscleMassKg)

  const frase = (d: Delta | null, label: string, unit: string) =>
    d && d.diff !== 0 ? `${d.diff < 0 ? 'bajó' : 'subió'} ${fmt(Math.abs(d.diff))} ${unit} de ${label}` : null
  const partes = [frase(peso, 'peso', 'kg'), frase(grasa, 'grasa', '%'), frase(musculo, 'músculo', 'kg')].filter((p): p is string => p !== null)

  const dias = rows.length >= 2 ? Math.round((Date.parse(rows[rows.length - 1].date) - Date.parse(rows[0].date)) / 86_400_000) : 0
  const periodo = dias >= 60 ? `${Math.round(dias / 30)} meses` : dias >= 14 ? `${Math.round(dias / 7)} semanas` : `${dias} día${dias === 1 ? '' : 's'}`
  const unir = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`)

  // Qué medida manda según el objetivo, y si lo bueno es que BAJE.
  const reglas: Record<string, { d: Delta | null; buenoSiBaja: boolean }> = {
    'Bajar de peso': { d: peso, buenoSiBaja: true },
    'Ganar músculo': { d: musculo, buenoSiBaja: false },
    Tonificar: { d: grasa, buenoSiBaja: true },
    'Rendimiento deportivo': { d: musculo, buenoSiBaja: false },
  }
  const regla = goal ? reglas[goal] : undefined

  let tono: 'bien' | 'ojo' | 'neutro' = 'neutro'
  let titulo = goal ? `Objetivo: ${goal.toLowerCase()}` : 'Avance'
  if (regla?.d) {
    const mejora = regla.buenoSiBaja ? regla.d.diff < 0 : regla.d.diff > 0
    const empeora = regla.buenoSiBaja ? regla.d.diff > 0 : regla.d.diff < 0
    if (mejora) {
      tono = 'bien'
      titulo = `Va bien hacia su objetivo: ${goal!.toLowerCase()}`
    } else if (empeora) {
      tono = 'ojo'
      titulo = `Ojo: se está alejando de su objetivo (${goal!.toLowerCase()})`
    } else {
      titulo = `Sin cambios hacia su objetivo (${goal!.toLowerCase()})`
    }
  }

  const detalle =
    rows.length < 2
      ? 'Es la primera medición. Con la próxima, acá aparece el avance comparado.'
      : partes.length
        ? `En ${periodo}: ${unir(partes)}.`
        : `En ${periodo} no hubo cambios medibles.`

  // Estilo según cómo va respecto al objetivo. Clases COMPLETAS a propósito:
  // Tailwind no detecta nombres armados por concatenación.
  const estilo = {
    bien: { wrap: 'border-ok bg-ok-soft', icon: 'text-ok', Icon: CheckCircle2 },
    ojo: { wrap: 'border-late bg-late-soft', icon: 'text-late', Icon: AlertTriangle },
    neutro: { wrap: 'border-accent bg-accent-soft', icon: 'text-accent', Icon: BarChart3 },
  }[tono]
  const Icon = estilo.Icon

  return (
    <section className={`flex items-center gap-4 rounded-2xl border-2 p-5 ${estilo.wrap}`}>
      <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-surface shadow-sm ${estilo.icon}`}>
        <Icon size={28} strokeWidth={2.4} aria-hidden />
      </div>
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="text-xl font-bold leading-tight">{titulo}</p>
        <p className="text-ink-2">{detalle}</p>
        {!goal && <p className="text-sm text-ink-3">Anote el objetivo del cliente para saber si va bien o mal respecto a él.</p>}
      </div>
    </section>
  )
}

const EVERY_OPTIONS = [1, 2, 3, 4, 6, 8, 12]
const weeksText = (n: number) => (n === 1 ? 'cada semana' : `cada ${n} semanas`)

/** Próxima revisión: última medición + cada cuántas semanas; se puede cambiar la frecuencia. */
function NextReview({ member, rows, onChange }: { member: MemberDetail; rows: Measurement[]; onChange: () => void }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const every = member.inbodyEveryWeeks ?? 4
  const last = rows.reduce<string | null>((acc, m) => (!acc || m.date > acc ? m.date : acc), null)
  const next = last ? addDaysKey(last.slice(0, 10), every * 7) : todayKey()
  const left = daysUntil(next)
  const late = !last || left <= 0
  const text = !last
    ? 'Todavía no se ha medido: le toca su primera medición.'
    : left === 0
      ? 'Le toca medirse hoy.'
      : left < 0
        ? `Se le pasó la medición hace ${-left} día${left === -1 ? '' : 's'} (era el ${longDate(next, true)}).`
        : `${longDate(next, true)} · en ${left} día${left === 1 ? '' : 's'}.`

  const setEvery = async (n: number) => {
    setBusy(true)
    try {
      await api.updateMember(member.id, { ...memberToInput(member), inbody: true, inbodyEveryWeeks: n })
      toast.show(`Se medirá ${weeksText(n)}.`)
      onChange()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'No se pudo guardar.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={`flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl border-2 p-4 max-sm:p-3.5 ${late ? 'border-late bg-late-soft' : 'border-accent bg-accent-soft'}`}>
      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface shadow-sm ${late ? 'text-late' : 'text-accent'}`}>
        <CalendarClock size={22} strokeWidth={2.3} aria-hidden />
      </div>
      <div className="min-w-[200px] flex-1">
        <p className="font-bold leading-tight">Próxima medición</p>
        <p className="text-sm text-ink-2">{text}</p>
      </div>
      <div className="w-full sm:w-auto sm:min-w-[170px]">
        <SelectField label="Frecuencia" value={String(every)} disabled={busy} onChange={(e) => void setEvery(Number(e.target.value))}>
          {EVERY_OPTIONS.map((n) => (
            <option key={n} value={n}>
              {weeksText(n)[0].toUpperCase() + weeksText(n).slice(1)}
            </option>
          ))}
        </SelectField>
      </div>
    </div>
  )
}

function NewMeasurement({ member, marked, onClose, onSaved }: { member: MemberDetail; marked: string[]; onClose: () => void; onSaved: () => void }) {
  const memberId = member.id
  // Si el cliente aún no tiene objetivo (ej.: no quiso medirse al inicio), hay
  // que preguntarlo ANTES de la primera medición: sin objetivo no hay contra
  // qué comparar el progreso.
  const needsGoal = !member.goal
  const [goal, setGoal] = useState('')
  const [f, setF] = useState({ date: todayKey(), weightKg: '', bodyFatPct: '', muscleMassKg: '', bmi: '', visceralFat: '', notes: '' })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const num = (s: string) => (s.trim() === '' ? null : Math.round(Number(s.replace(',', '.')) * 10) / 10)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const body: MeasurementInput = {
      date: f.date,
      weightKg: num(f.weightKg),
      bodyFatPct: num(f.bodyFatPct),
      muscleMassKg: num(f.muscleMassKg),
      bmi: num(f.bmi),
      visceralFat: num(f.visceralFat),
      notes: f.notes.trim() || null,
    }
    const nums = [body.weightKg, body.bodyFatPct, body.muscleMassKg, body.bmi, body.visceralFat]
    if (nums.some((n) => n !== null && Number.isNaN(n))) return setError('Revise los números: use solo cifras, por ejemplo 72,5.')
    if (nums.every((n) => n === null)) return setError('Anote al menos una medida.')
    if (needsGoal && !goal) return setError('Primero elija el objetivo del cliente.')
    setBusy(true)
    setError(null)
    try {
      if (needsGoal) await api.updateMember(memberId, { ...memberToInput(member), goal })
      await api.addMeasurement(memberId, body)
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar.')
      setBusy(false)
    }
  }

  const numProps = { inputMode: 'decimal' as const, autoComplete: 'off' }

  // Enter pasa al SIGUIENTE campo en vez de enviar todo el InBody (pedido de
  // Oscar). En el textarea (Notas) Enter hace salto de línea y en un botón
  // deja enviar/actuar normal. Solo se envía con "Guardar medición".
  const onKeyDownNext = (e: KeyboardEvent<HTMLFormElement>) => {
    if (e.key !== 'Enter') return
    const el = e.target as HTMLElement
    if (el.tagName === 'TEXTAREA' || el.tagName === 'BUTTON') return
    e.preventDefault()
    const campos = Array.from(
      e.currentTarget.querySelectorAll<HTMLElement>('input, textarea, button'),
    ).filter((n) => !(n as HTMLInputElement).disabled && n.tabIndex !== -1)
    const next = campos[campos.indexOf(el) + 1]
    next?.focus()
  }

  return (
    <Modal title="Nueva medición" onClose={onClose} wide>
      <form onSubmit={submit} onKeyDown={onKeyDownNext} className="flex flex-col gap-5">
        {needsGoal && (
          <div className="flex flex-col gap-2 rounded-xl border border-line p-4">
            <p className="font-bold">Primero, su objetivo</p>
            <p className="text-sm text-ink-2">Este cliente todavía no tiene objetivo. Elíjalo para que Recallyah mida su progreso contra él.</p>
            <SelectField label="Objetivo" value={goal} onChange={(e) => setGoal(e.target.value)}>
              <option value="">Sin indicar</option>
              {GOALS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </SelectField>
          </div>
        )}
        <div className="grid grid-cols-3 gap-5 max-md:grid-cols-2 max-sm:grid-cols-1">
          <div className="col-span-3 max-md:col-span-2 max-sm:col-span-1">
            <DateField
              label="Fecha"
              required
              marked={marked}
              value={f.date}
              max={todayKey()}
              hint={f.date ? `Próxima medición: ${longDate(addDaysKey(f.date, (member.inbodyEveryWeeks ?? 4) * 7), true)} (${weeksText(member.inbodyEveryWeeks ?? 4)}).` : undefined}
              onChange={set('date')}
            />
          </div>
          <TextField label="Peso (kg)" value={f.weightKg} onChange={set('weightKg')} placeholder="72,5" autoFocus {...numProps} />
          <TextField label="Grasa corporal (%)" value={f.bodyFatPct} onChange={set('bodyFatPct')} placeholder="25,3" {...numProps} />
          <TextField label="Masa muscular (kg)" value={f.muscleMassKg} onChange={set('muscleMassKg')} {...numProps} />
          <TextField label="IMC" value={f.bmi} onChange={set('bmi')} {...numProps} />
          <TextField label="Grasa visceral" value={f.visceralFat} onChange={set('visceralFat')} {...numProps} />
        </div>
        <TextArea label="Notas" value={f.notes} onChange={set('notes')} />
        {error && <p className="font-bold text-late">{error}</p>}
        <div className="flex justify-end gap-3">
          <button type="button" className="btn" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Guardando…' : 'Guardar medición'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function Questionnaire({ memberId }: { memberId: string }) {
  const toast = useToast()
  const { data, error, loading, reload } = useLoad(() => api.answers(memberId), [memberId])
  const [values, setValues] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (data) setValues(Object.fromEntries(data.map((a) => [a.question.id, a.value])))
  }, [data])

  if (loading && !data) return <Loading />
  if (error || !data) return <ErrorBox text={error ?? 'No se pudo cargar.'} onRetry={reload} />

  const changed = data.some((a) => (values[a.question.id] ?? '') !== a.value)
  const save = async () => {
    setBusy(true)
    try {
      await api.saveAnswers(
        memberId,
        data.map((a) => ({ questionId: a.question.id, value: values[a.question.id] ?? '' })),
      )
      toast.show('Cuestionario guardado.')
      reload()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'No se pudo guardar.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="flex flex-col gap-5">
      <div>
        <h2>Cuestionario inicial</h2>
        <p className="mt-1 text-ink-2">Llénelo junto con el cliente el primer día.</p>
      </div>
      {data.length === 0 ? (
        <p className="text-ink-2">No hay preguntas. Agréguelas en Medidas → Preguntas.</p>
      ) : (
        <div className="panel flex flex-col gap-6 p-7 max-md:p-5">
          {data.map((a) => (
            <QuestionInput key={a.question.id} a={a} value={values[a.question.id] ?? ''} onChange={(v) => setValues({ ...values, [a.question.id]: v })} />
          ))}
          <button className="btn self-start" onClick={save} disabled={busy || !changed}>
            {busy ? 'Guardando…' : changed ? 'Guardar respuestas' : 'Respuestas guardadas'}
          </button>
        </div>
      )}
    </section>
  )
}

function QuestionInput({ a, value, onChange }: { a: Answer; value: string; onChange: (v: string) => void }) {
  const q = a.question
  if (q.type === 'CHOICE') {
    return (
      <fieldset>
        <legend className="mb-2 font-bold">{q.text}</legend>
        <div className="flex flex-wrap gap-2">
          {q.options.map((o) => (
            <button key={o} type="button" className="chip !min-h-[30px] !px-3.5" aria-pressed={value === o} onClick={() => onChange(value === o ? '' : o)}>
              {o}
            </button>
          ))}
        </div>
      </fieldset>
    )
  }
  if (q.type === 'NUMBER') {
    return <TextField label={q.text} inputMode="numeric" value={value} onChange={(e) => onChange(e.target.value.replace(/[^\d]/g, '').slice(0, 3))} className="input max-w-[160px]" />
  }
  return <TextArea label={q.text} value={value} onChange={(e) => onChange(e.target.value)} className="input !min-h-[60px]" />
}
