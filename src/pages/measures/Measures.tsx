import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import * as api from '../../lib/api'
import type { Question, QuestionType } from '../../lib/api'
import { useSession } from '../../data/session'
import { useToast } from '../../components/toast'
import { ErrorBox, Loading, Modal, PageHeader, SelectField, TextField, useLoad } from '../../components/ui'
import MemberSearch from '../../components/MemberSearch'

const TYPE_LABEL: Record<QuestionType, string> = {
  TEXT: 'Respuesta escrita',
  CHOICE: 'Elegir una opción',
  NUMBER: 'Un número',
}

/** Sección "Medidas": elegir cliente para medirlo, y armar las preguntas del gym. */
export default function Measures() {
  const nav = useNavigate()
  const { can } = useSession()

  return (
    <>
      <PageHeader title="Medidas" subtitle="Busque al cliente para anotar su medición InBody o llenar su cuestionario." />
      <div className="mb-12">
        <MemberSearch onPick={(m) => nav(`/miembros/${m.id}?tab=medidas`)} />
      </div>
      {can('settings') && <QuestionsEditor />}
      <p className="mt-10 max-w-prose text-sm text-ink-2">
        Las medidas y respuestas son datos de salud: solo las ve el personal de este gimnasio. El gimnasio tampoco ve los
        hábitos personales del cliente en la app.
      </p>
    </>
  )
}

function QuestionsEditor() {
  const toast = useToast()
  const { data, error, loading, reload } = useLoad(api.questions, [])
  const [editing, setEditing] = useState<Question | 'new' | null>(null)

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2>Preguntas del cuestionario inicial</h2>
          <p className="mt-1 text-ink-2">Agregue o quite preguntas según la forma de trabajar de su gimnasio.</p>
        </div>
        <button className="btn" onClick={() => setEditing('new')}>
          <Plus size={14} aria-hidden />
          Agregar pregunta
        </button>
      </div>
      {loading && !data && <Loading />}
      {error && <ErrorBox text={error} onRetry={reload} />}
      {data && (
        <ol className="panel m-0 list-none overflow-hidden p-0">
          {data.map((q) => (
            <li key={q.id} className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-3 first:border-t-0">
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{q.text}</span>
                <span className="block text-sm text-ink-2">
                  {TYPE_LABEL[q.type]}
                  {q.type === 'CHOICE' && `: ${q.options.join(', ')}`}
                </span>
              </span>
              <button className="btn btn-sm" onClick={() => setEditing(q)}>
                <Pencil size={14} aria-hidden />
                Cambiar
              </button>
              <button
                className="btn btn-ghost btn-sm px-2"
                aria-label={`Quitar “${q.text}”`}
                title="Quitar"
                onClick={async () => {
                  await api.archiveQuestion(q.id)
                  reload()
                  toast.show('Pregunta quitada.', {
                    undo: async () => {
                      await api.restoreQuestion(q.id)
                      reload()
                    },
                  })
                }}
              >
                <Trash2 size={15} />
              </button>
            </li>
          ))}
          {data.length === 0 && <li className="p-5 text-ink-2">No hay preguntas.</li>}
        </ol>
      )}
      {editing && (
        <QuestionDialog
          question={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            toast.show('Pregunta guardada.')
            reload()
          }}
        />
      )}
    </section>
  )
}

function QuestionDialog({ question, onClose, onSaved }: { question: Question | null; onClose: () => void; onSaved: () => void }) {
  const [text, setText] = useState(question?.text ?? '')
  const [type, setType] = useState<QuestionType>(question?.type ?? 'TEXT')
  const [options, setOptions] = useState((question?.options ?? []).join('\n'))
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const body = { text: text.trim(), type, options: type === 'CHOICE' ? options.split('\n').map((o) => o.trim()).filter(Boolean) : [] }
    try {
      if (question) await api.updateQuestion(question.id, body)
      else await api.createQuestion(body)
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar.')
      setBusy(false)
    }
  }

  return (
    <Modal title={question ? 'Cambiar pregunta' : 'Agregar pregunta'} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-5">
        <TextField label="Pregunta" required value={text} onChange={(e) => setText(e.target.value)} autoFocus minLength={2} />
        <SelectField label="Tipo de respuesta" value={type} onChange={(e) => setType(e.target.value as QuestionType)}>
          {(Object.keys(TYPE_LABEL) as QuestionType[]).map((t) => (
            <option key={t} value={t}>
              {TYPE_LABEL[t]}
            </option>
          ))}
        </SelectField>
        {type === 'CHOICE' && (
          <label className="field">
            <span>Opciones</span>
            <textarea className="input" value={options} onChange={(e) => setOptions(e.target.value)} placeholder={'Una opción por línea\nEj.: Sí\nNo'} />
            <small>Escriba una opción por línea (mínimo 2).</small>
          </label>
        )}
        {error && <p className="font-bold text-late">{error}</p>}
        <div className="flex justify-end gap-3">
          <button type="button" className="btn" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Guardando…' : 'Guardar pregunta'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
