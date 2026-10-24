import { Plus, X } from 'lucide-react'
import type { ClassFields, FieldMode } from '../../lib/api'
import { Segmented } from '../../components/board'

// Qué datos le pide el gimnasio a quien se apunta a una clase. La app arma el
// formulario con lo que se active acá. Nombre y correo salen siempre de la cuenta.
const MODES: Array<{ id: FieldMode; label: string }> = [
  { id: 'off', label: 'No pedir' },
  { id: 'optional', label: 'Opcional' },
  { id: 'required', label: 'Obligatorio' },
]

const FIXED: Array<{ key: 'cedula' | 'telefono' | 'nivel' | 'nota'; label: string; hint?: string }> = [
  { key: 'cedula', label: 'Cédula' },
  { key: 'telefono', label: 'Teléfono' },
  { key: 'nivel', label: 'Nivel', hint: 'Principiante, intermedio o avanzado' },
  { key: 'nota', label: 'Nota para el instructor', hint: 'Lesiones o limitaciones' },
]

export const MAX_CUSTOM = 5

export default function FieldsEditor({ value, onChange }: { value: ClassFields; onChange: (v: ClassFields) => void }) {
  const set = (patch: Partial<ClassFields>) => onChange({ ...value, ...patch })

  return (
    <div className="panel overflow-hidden">
      <Row title="Nombre completo" hint="Sale de la cuenta de la persona">
        <span className="chip">Siempre</span>
      </Row>
      <Row title="Correo" hint="Sale de la cuenta. Con él se reconoce al cliente">
        <span className="chip">Siempre</span>
      </Row>

      {FIXED.map((f) => (
        <Row key={f.key} title={f.label} hint={f.hint}>
          <Segmented label={f.label} value={value[f.key]} options={MODES} onChange={(m) => set({ [f.key]: m })} />
        </Row>
      ))}

      <Row title="Acompañante" hint="Ocupa un cupo más">
        <Segmented
          label="Acompañante"
          value={value.acompanante ? 'yes' : 'no'}
          options={[
            { id: 'no', label: 'No permitir' },
            { id: 'yes', label: 'Permitir' },
          ]}
          onChange={(v) => set({ acompanante: v === 'yes' })}
        />
      </Row>

      {value.custom.map((q, i) => (
        <Row
          key={q.id}
          title={
            <input
              className="input !h-9"
              value={q.label}
              maxLength={100}
              placeholder="Escriba su pregunta"
              aria-label={`Pregunta propia ${i + 1}`}
              onChange={(e) => set({ custom: value.custom.map((c) => (c.id === q.id ? { ...c, label: e.target.value } : c)) })}
            />
          }
          hint="Pregunta propia · texto corto"
        >
          <Segmented
            label={`Pregunta ${i + 1}`}
            value={q.mode}
            options={[
              { id: 'optional', label: 'Opcional' },
              { id: 'required', label: 'Obligatorio' },
            ]}
            onChange={(m) => set({ custom: value.custom.map((c) => (c.id === q.id ? { ...c, mode: m } : c)) })}
          />
          <button type="button" className="btn btn-sm" aria-label="Quitar pregunta" onClick={() => set({ custom: value.custom.filter((c) => c.id !== q.id) })}>
            <X size={15} aria-hidden />
          </button>
        </Row>
      ))}

      {value.custom.length < MAX_CUSTOM && (
        <div className="px-4 py-3">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => set({ custom: [...value.custom, { id: `q${Date.now().toString(36)}`, label: '', mode: 'optional' }] })}
          >
            <Plus size={15} aria-hidden />
            Agregar pregunta propia
          </button>
        </div>
      )}
    </div>
  )
}

function Row({ title, hint, children }: { title: React.ReactNode; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 last:border-b-0">
      <div className="min-w-[200px] flex-1">
        <div className="font-semibold">{title}</div>
        {hint && <div className="text-sm text-ink-2">{hint}</div>}
      </div>
      <div className="flex items-center gap-2">{children}</div>
    </div>
  )
}

/** Quita las preguntas propias vacías antes de guardar. */
export function cleanFields(f: ClassFields): ClassFields {
  return { ...f, custom: f.custom.filter((c) => c.label.trim()).map((c) => ({ ...c, label: c.label.trim() })) }
}
