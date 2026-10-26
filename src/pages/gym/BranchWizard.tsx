import { useState } from 'react'
import type { FormEvent } from 'react'
import * as api from '../../lib/api'
import type { Branch } from '../../lib/api'
import { useSede } from '../../data/sede'
import { marketOf } from '../../lib/markets'
import { SERVICES, TIMES, hoursText, readSchedule, timeLabel } from '../../lib/schedule'
import type { DayHours, Schedule } from '../../lib/schedule'
import { Modal, SelectField, TextField } from '../../components/ui'

const STEPS = ['Su gimnasio', 'Contacto', 'Horario y servicios'] as const

/**
 * Ficha completa de una sede en tres pasos cortos, con preguntas en lenguaje
 * llano para que el dueño sepa qué escribir en cada campo.
 */
export default function BranchWizard({ branch, country, onClose, onSaved }: { branch: Branch | null; country: string; onClose: () => void; onSaved: () => void }) {
  const market = marketOf(country)
  const { refresh: refreshSedes } = useSede()
  const isMain = Boolean(branch?.isMain)
  const [step, setStep] = useState(0)
  const [f, setF] = useState({
    name: branch && !(branch.isMain && ['Mi gimnasio', 'Sede principal'].includes(branch.name)) ? branch.name : '',
    address: branch?.address ?? '',
    reference: branch?.reference ?? '',
    phone: branch?.phone ?? '',
    sameWhatsapp: !branch?.whatsapp || branch.whatsapp === branch.phone,
    whatsapp: branch?.whatsapp ?? '',
    email: branch?.email ?? '',
    managerName: branch?.managerName ?? '',
    active: branch?.active ?? true,
  })
  const [schedule, setSchedule] = useState<Schedule>(readSchedule(branch?.schedule))
  const [services, setServices] = useState<string[]>(branch?.services ?? [])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const n = (s: string) => s.trim() || null
  const last = step === STEPS.length - 1

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!last) return setStep(step + 1)
    setBusy(true)
    setError(null)
    const body: api.BranchInput = {
      name: f.name.trim(),
      address: n(f.address),
      reference: n(f.reference),
      phone: n(f.phone),
      whatsapp: f.sameWhatsapp ? n(f.phone) : n(f.whatsapp),
      email: n(f.email),
      managerName: n(f.managerName),
      hours: hoursText(schedule),
      schedule,
      services,
      active: f.active,
    }
    try {
      if (branch) await api.updateBranch(branch.id, body)
      else await api.createBranch(body)
      refreshSedes()
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar.')
      setBusy(false)
    }
  }

  return (
    <Modal title={branch ? (isMain ? 'Datos de su gimnasio' : 'Editar gimnasio') : 'Agregar gimnasio'} onClose={onClose} wide large>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <ol className="wiz-steps" aria-label="Pasos">
          {STEPS.map((s, i) => (
            <li key={s} className={i === step ? 'is-now' : i < step ? 'is-done' : ''} aria-current={i === step ? 'step' : undefined}>
              <span>{i + 1}</span>
              {s}
            </li>
          ))}
        </ol>

        {step === 0 && (
          <>
            <p className="wiz-ask">¿Cómo se llama y dónde queda?</p>
            <TextField
              label={isMain ? 'Nombre del gimnasio' : 'Nombre del gimnasio'}
              required
              value={f.name}
              onChange={set('name')}
              autoFocus
              hint={isMain ? 'El nombre que ven sus clientes en la app.' : 'Por ejemplo: “Mi gimnasio · Centro”.'}
            />
            <TextField label="Dirección" required value={f.address} onChange={set('address')} placeholder={market.address} hint="Calle, barrio o colonia y ciudad, para que lo encuentren." />
            <TextField label="¿Cómo llegar? (opcional)" value={f.reference} onChange={set('reference')} placeholder="Frente al parque, segundo piso" />
          </>
        )}

        {step === 1 && (
          <>
            <p className="wiz-ask">¿Cómo lo contactan sus clientes?</p>
            <div className="grid grid-cols-2 gap-4 max-md:grid-cols-1">
              <TextField label="Teléfono" type="tel" required value={f.phone} onChange={set('phone')} placeholder={market.phone} autoFocus />
              <TextField label="Correo (opcional)" type="email" value={f.email} onChange={set('email')} />
            </div>
            <label className="flex items-center gap-2.5">
              <input type="checkbox" className="h-5 w-5" checked={f.sameWhatsapp} onChange={(e) => setF({ ...f, sameWhatsapp: e.target.checked })} />
              Ese teléfono también tiene WhatsApp
            </label>
            {!f.sameWhatsapp && <TextField label="WhatsApp" type="tel" value={f.whatsapp} onChange={set('whatsapp')} placeholder={market.phone} />}
            <TextField label="¿Quién atiende este gimnasio? (opcional)" value={f.managerName} onChange={set('managerName')} hint="El nombre del encargado o recepcionista." />
          </>
        )}

        {step === 2 && (
          <>
            <p className="wiz-ask">¿Cuándo abre?</p>
            <div className="wiz-days">
              <DayRow label="Lunes a viernes" value={schedule.weekdays} onChange={(d) => setSchedule({ ...schedule, weekdays: d })} />
              <DayRow label="Sábado" value={schedule.saturday} onChange={(d) => setSchedule({ ...schedule, saturday: d })} />
              <DayRow label="Domingo" value={schedule.sunday} onChange={(d) => setSchedule({ ...schedule, sunday: d })} />
            </div>
            <p className="wiz-ask">¿Qué ofrece?</p>
            <div className="wiz-chips" role="group" aria-label="Servicios">
              {SERVICES.map((s) => (
                <button
                  key={s}
                  type="button"
                  className="wiz-chip"
                  aria-pressed={services.includes(s)}
                  onClick={() => setServices(services.includes(s) ? services.filter((x) => x !== s) : [...services, s])}
                >
                  {s}
                </button>
              ))}
            </div>
            {branch && !isMain && (
              <label className="flex items-center gap-2.5">
                <input type="checkbox" className="h-5 w-5" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />
                Gimnasio activo
              </label>
            )}
          </>
        )}

        {error && <p className="font-bold text-late">{error}</p>}
        <div className="flex justify-between gap-3">
          <button type="button" className="btn" onClick={step === 0 ? onClose : () => setStep(step - 1)} disabled={busy}>
            {step === 0 ? 'Cancelar' : 'Atrás'}
          </button>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Guardando…' : last ? (branch ? 'Guardar' : 'Agregar gimnasio') : 'Continuar'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function DayRow({ label, value, onChange }: { label: string; value: DayHours; onChange: (d: DayHours) => void }) {
  return (
    <div className={`wiz-day ${value.open ? '' : 'is-closed'}`}>
      <label className="wiz-day-name">
        <input type="checkbox" className="h-5 w-5" checked={value.open} onChange={(e) => onChange({ ...value, open: e.target.checked })} />
        {label}
      </label>
      {value.open ? (
        <div className="wiz-day-times">
          <SelectField label="Abre" value={value.from} onChange={(e) => onChange({ ...value, from: e.target.value })}>
            {TIMES.map((t) => (
              <option key={t} value={t}>
                {timeLabel(t)}
              </option>
            ))}
          </SelectField>
          <SelectField label="Cierra" value={value.to} onChange={(e) => onChange({ ...value, to: e.target.value })}>
            {TIMES.map((t) => (
              <option key={t} value={t}>
                {timeLabel(t)}
              </option>
            ))}
          </SelectField>
        </div>
      ) : (
        <span className="wiz-day-off">Cerrado</span>
      )}
    </div>
  )
}

