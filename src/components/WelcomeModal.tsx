import { useState } from 'react'
import type { FormEvent } from 'react'
import * as api from '../lib/api'
import type { GymSettings } from '../lib/api'
import { useSession } from '../data/session'
import { COUNTRIES, marketOf } from '../lib/markets'
import { COLOR_PRESETS } from '../lib/brandColors'
import { Modal, SelectField, TextField } from './ui'

/**
 * Primer ingreso del propietario: ventana que no se cierra hasta que deje sus
 * datos de contacto y los básicos del gimnasio. Así Recallyah puede escribirle.
 */
export default function WelcomeModal({ gym, onDone }: { gym: GymSettings; onDone: (g: GymSettings) => void }) {
  const { email } = useSession()
  const [first, ...rest] = (gym.ownerName ?? '').split(' ')
  const [f, setF] = useState({
    gymName: /^mi gimnasio$/i.test(gym.name.trim()) ? '' : gym.name,
    firstName: first ?? '',
    lastName: rest.join(' '),
    ownerEmail: gym.ownerEmail ?? email ?? '',
    ownerPhone: gym.ownerPhone ?? '',
    country: gym.country === 'MX' ? 'MX' : 'CR',
    timezone: gym.timezone,
  })
  const [color, setColor] = useState(gym.color ?? COLOR_PRESETS[0])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const market = marketOf(f.country)
  const zone = market.zones.some(([z]) => z === f.timezone) ? f.timezone : market.zones[0][0]
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const next: GymSettings = {
      ...gym,
      name: f.gymName.trim(),
      ownerName: `${f.firstName.trim()} ${f.lastName.trim()}`,
      ownerEmail: f.ownerEmail.trim(),
      ownerPhone: f.ownerPhone.trim(),
      country: f.country,
      currency: market.currency,
      timezone: zone,
      color,
    }
    try {
      await api.updateSettings({
        name: next.name,
        location: next.location,
        ownerName: next.ownerName,
        ownerPhone: next.ownerPhone,
        managerName: next.managerName,
        managerPhone: next.managerPhone,
        phone: next.phone,
        email: next.email,
        country: next.country,
        currency: next.currency,
        timezone: next.timezone,
        hours: next.hours,
        logoUrl: next.logoUrl,
        color: next.color,
        ownerEmail: next.ownerEmail,
        managerEmail: next.managerEmail,
      })
      onDone(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar.')
      setBusy(false)
    }
  }

  return (
    <Modal title="Bienvenido a Recallyah Board" onClose={() => undefined} wide>
      <form onSubmit={submit} className="flex flex-col gap-6">
        <p className="text-ink-2">
          Para dejar su cuenta lista, cuéntenos quién es. Usaremos su teléfono solo para acompañarlo en el inicio.
        </p>
        <div className="grid grid-cols-2 gap-5 max-md:grid-cols-1">
          <div className="col-span-2 max-md:col-span-1">
            <TextField label="Nombre del gimnasio" required placeholder="Ej.: Gimnasio Fuerza Total" value={f.gymName} onChange={set('gymName')} autoFocus />
          </div>
          <TextField label="Nombre del dueño" required value={f.firstName} onChange={set('firstName')} autoComplete="given-name" />
          <TextField label="Apellidos" required value={f.lastName} onChange={set('lastName')} autoComplete="family-name" />
          <TextField label="Correo de contacto" type="email" required value={f.ownerEmail} onChange={set('ownerEmail')} autoComplete="email" />
          <TextField
            label="Teléfono o WhatsApp"
            type="tel"
            required
            minLength={6}
            value={f.ownerPhone}
            onChange={set('ownerPhone')}
            placeholder={market.phone}
            autoComplete="tel"
          />
          <SelectField
            label="País"
            value={f.country}
            onChange={(e) => setF({ ...f, country: e.target.value, timezone: marketOf(e.target.value).zones[0][0] })}
            hint="Define el formato de su panel."
          >
            {COUNTRIES.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </SelectField>
          {market.zones.length > 1 && (
            <SelectField label="Zona horaria" value={zone} onChange={set('timezone')} hint="Elija la de su ciudad.">
              {market.zones.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </SelectField>
          )}
        </div>
        <div className="field">
          <span>Color del gimnasio</span>
          <div className="flex flex-wrap items-center gap-2">
            {COLOR_PRESETS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Color ${c}`}
                onClick={() => setColor(c)}
                className="h-9 w-9 rounded-full border-2"
                style={{ background: c, borderColor: color === c ? 'var(--ink)' : 'transparent' }}
              />
            ))}
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              aria-label="Color personalizado"
              className="h-9 w-9 cursor-pointer rounded-full border border-line bg-transparent p-0"
            />
          </div>
          <small>Así se ve su panel y sus rutinas con #gym en la app.</small>
        </div>
        {error && <p className="font-bold text-late">{error}</p>}
        <button className="btn btn-primary self-end" disabled={busy}>
          {busy ? 'Guardando…' : 'Empezar'}
        </button>
      </form>
    </Modal>
  )
}
