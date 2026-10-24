import { PERMISSION_OPTIONS } from '../lib/permissions'

/** Lista de casillas con lo que la persona podrá hacer. "Ver a los clientes" siempre va incluido. */
export default function PermissionPicker({ value, onChange }: { value: string[]; onChange: (next: string[]) => void }) {
  const toggle = (key: string) => onChange(value.includes(key) ? value.filter((k) => k !== key) : [...value, key])
  return (
    <fieldset className="perm-box">
      <legend>¿Qué podrá hacer?</legend>
      <label className="perm-row is-fixed">
        <input type="checkbox" checked disabled />
        <span>
          <b>Ver a los clientes</b>
          <small>Siempre incluido.</small>
        </span>
      </label>
      {PERMISSION_OPTIONS.map((p) => (
        <label key={p.key} className="perm-row">
          <input type="checkbox" checked={value.includes(p.key)} onChange={() => toggle(p.key)} />
          <span>
            <b>{p.label}</b>
            <small>{p.help}</small>
          </span>
        </label>
      ))}
    </fieldset>
  )
}
