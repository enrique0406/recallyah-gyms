import { Store } from 'lucide-react'
import { useSede } from '../data/sede'
import { sedeColor } from '../lib/sedeColor'
import { SelectField } from './ui'

/** Punto de color de una sede: mismo id, mismo color siempre. */
export function SedeDot({ id }: { id: string }) {
  return <i className="sede-dot" style={{ background: sedeColor(id) }} aria-hidden />
}

/** Mini panel del gimnasio: desplegable para ver todas las sedes o una sola. */
export default function SedeBar() {
  const { branches, sedeId, setSedeId } = useSede()
  if (branches.length === 0) return null
  return (
    <div className="sedebar" role="group" aria-label="Gimnasio">
      <span className="sedebar-label">
        {sedeId ? <SedeDot id={sedeId} /> : <Store size={16} aria-hidden />}
        Ver gimnasio
      </span>
      <div className="sedebar-select">
        <SelectField label="Gimnasio" value={sedeId ?? ''} onChange={(e) => setSedeId(e.target.value || null)}>
          <option value="">Todos los gimnasios</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id} style={{ color: sedeColor(b.id) }}>
              {b.name}
            </option>
          ))}
        </SelectField>
      </div>
    </div>
  )
}

/** Campo "Sede" de un formulario: una sede o todas. No aparece si el gimnasio tiene una sola. */
export function SedeSelect({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { branches, multi } = useSede()
  if (!multi) return null
  return (
    <SelectField label="Gimnasio" value={value} onChange={(e) => onChange(e.target.value)} hint="Elija el gimnasio al que pertenece, o todos.">
      <option value="">Todos los gimnasios</option>
      {branches.map((b) => (
        <option key={b.id} value={b.id} style={{ color: sedeColor(b.id) }}>
          {b.name}
        </option>
      ))}
    </SelectField>
  )
}

/** Etiqueta con el nombre de la sede (o "Todas las sedes") para las listas. */
export function SedeTag({ id }: { id: string | null }) {
  const { branches, multi } = useSede()
  if (!multi) return null
  return (
    <span className="sede-tag">
      {id && <SedeDot id={id} />}
      {id ? (branches.find((b) => b.id === id)?.name ?? 'Gimnasio') : 'Todos los gimnasios'}
    </span>
  )
}
