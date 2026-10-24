import { useEffect, useState } from 'react'
import DateField from '../../components/DateField'
import type { FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import * as api from '../../lib/api'
import type { Answer, Measurement, MeasurementInput } from '../../lib/api'
import { useToast } from '../../components/toast'
import { ErrorBox, Loading, Modal, TextArea, TextField, useLoad } from '../../components/ui'
import TrendChart from '../../components/TrendChart'
import { longDate, todayKey } from '../../lib/format'

/** Pestaña "Medidas" del cliente: cuestionario inicial + mediciones InBody. */
export default function MeasuresTab({ memberId }: { memberId: string }) {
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

        {ms.loading && !ms.data && <Loading />}
        {ms.error && <ErrorBox text={ms.error} onRetry={ms.reload} />}
        {ms.data && ms.data.length === 0 && <p className="text-ink-2">Todavía no hay mediciones. Anote la primera con “Nueva medición”.</p>}

        {ms.data && ms.data.length > 0 && (
          <>
            <div className="grid grid-cols-2 gap-5 max-lg:grid-cols-1">
              {series('weightKg').length > 0 && <TrendChart title="Peso" unit="kg" points={series('weightKg')} />}
              {series('bodyFatPct').length > 0 && <TrendChart title="Grasa corporal" unit="%" points={series('bodyFatPct')} />}
            </div>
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

      <Questionnaire memberId={memberId} />

      {adding && (
        <NewMeasurement
          memberId={memberId}
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false)
            toast.show('Medición guardada.')
            ms.reload()
          }}
        />
      )}
    </div>
  )
}

function History({ rows, onDelete }: { rows: Measurement[]; onDelete: (m: Measurement) => void }) {
  const cell = (v: number | null, unit = '') => (v === null ? <span className="text-ink-3">—</span> : `${v.toLocaleString('es')}${unit}`)
  return (
    <div className="panel overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">Historial de mediciones</caption>
        <thead>
          <tr className="text-sm text-ink-2">
            {['Fecha', 'Peso', '% grasa', 'Músculo', 'IMC', 'Grasa visceral', 'Notas', ''].map((h) => (
              <th key={h} className="whitespace-nowrap border-b border-line px-4 py-3 font-bold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[...rows].reverse().map((m) => (
            <tr key={m.id} className="border-t border-line first:border-t-0">
              <td className="whitespace-nowrap px-4 py-3 font-bold">{longDate(m.date, true)}</td>
              <td className="whitespace-nowrap px-4 py-3">{cell(m.weightKg, ' kg')}</td>
              <td className="whitespace-nowrap px-4 py-3">{cell(m.bodyFatPct, ' %')}</td>
              <td className="whitespace-nowrap px-4 py-3">{cell(m.muscleMassKg, ' kg')}</td>
              <td className="whitespace-nowrap px-4 py-3">{cell(m.bmi)}</td>
              <td className="whitespace-nowrap px-4 py-3">{cell(m.visceralFat)}</td>
              <td className="max-w-[240px] px-4 py-3 text-ink-2">{m.notes}</td>
              <td className="px-2 py-1 text-right">
                <button className="btn btn-ghost btn-sm px-2" aria-label={`Borrar medición del ${longDate(m.date)}`} title="Borrar" onClick={() => onDelete(m)}>
                  <Trash2 size={15} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function NewMeasurement({ memberId, onClose, onSaved }: { memberId: string; onClose: () => void; onSaved: () => void }) {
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
    setBusy(true)
    setError(null)
    try {
      await api.addMeasurement(memberId, body)
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar.')
      setBusy(false)
    }
  }

  const numProps = { inputMode: 'decimal' as const, autoComplete: 'off' }
  return (
    <Modal title="Nueva medición" onClose={onClose} wide>
      <form onSubmit={submit} className="flex flex-col gap-5">
        <div className="grid grid-cols-3 gap-5 max-md:grid-cols-2">
          <DateField label="Fecha" required value={f.date} max={todayKey()} onChange={set('date')} />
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
