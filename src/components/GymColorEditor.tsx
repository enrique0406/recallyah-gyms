import { useEffect, useState } from 'react'
import { Check, Folder } from 'lucide-react'
import * as api from '../lib/api'
import type { GymSettings } from '../lib/api'
import { COLOR_PRESETS } from '../lib/brandColors'
import { useToast } from './toast'

/**
 * Color del gimnasio, en el perfil. Es el color de la carpeta "gym" que ven las personas en la
 * app (donde están sus rutinas) y el de este panel: al cambiarlo, las carpetas de quienes ya
 * tienen sus rutinas se actualizan solas.
 */
export default function GymColorEditor() {
  const toast = useToast()
  const [s, setS] = useState<GymSettings | null>(null)
  const [color, setColor] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api.settings().then(
      (g) => {
        setS(g)
        setColor(g.color ?? COLOR_PRESETS[0])
      },
      () => undefined,
    )
  }, [])

  if (!s) return null
  const changed = color.toLowerCase() !== (s.color ?? COLOR_PRESETS[0]).toLowerCase()

  const save = async () => {
    setBusy(true)
    try {
      await api.updateSettings({
        name: s.name,
        location: s.location,
        ownerName: s.ownerName,
        ownerPhone: s.ownerPhone,
        managerName: s.managerName,
        managerPhone: s.managerPhone,
        phone: s.phone,
        email: s.email,
        country: s.country,
        currency: s.currency,
        timezone: s.timezone,
        hours: s.hours,
        logoUrl: s.logoUrl,
        color,
        ownerEmail: s.ownerEmail,
        managerEmail: s.managerEmail,
      })
      setS({ ...s, color })
      toast.show('Color guardado. Las carpetas en la app se actualizan solas.')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'No se pudo guardar el color.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="mb-5 flex flex-col gap-3 border-b border-line pb-5">
      <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-3">Color del gimnasio</h4>
      <p className="-mt-1 text-xs text-ink-3">Es el color de la carpeta de rutinas que ven sus personas en la app.</p>
      <div className="flex flex-wrap items-center gap-2">
        {COLOR_PRESETS.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`Color ${c}`}
            aria-pressed={color.toLowerCase() === c.toLowerCase()}
            onClick={() => setColor(c)}
            className="flex h-7 w-7 items-center justify-center rounded-full border-2"
            style={{ background: c, borderColor: color.toLowerCase() === c.toLowerCase() ? 'var(--ink)' : 'transparent' }}
          >
            {color.toLowerCase() === c.toLowerCase() && <Check size={13} color="#fff" aria-hidden />}
          </button>
        ))}
        <input
          type="color"
          value={color}
          onChange={(e) => setColor(e.target.value)}
          aria-label="Color personalizado"
          className="h-7 w-7 cursor-pointer rounded-full border border-line bg-transparent p-0"
        />
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex min-w-0 items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-bold text-white" style={{ background: color }}>
          <Folder size={14} aria-hidden />
          <span className="truncate">#gym · Pierna — Promedio</span>
        </span>
        <button type="button" className="btn btn-primary btn-sm shrink-0" disabled={!changed || busy} onClick={save}>
          {busy ? 'Guardando…' : 'Guardar color'}
        </button>
      </div>
    </section>
  )
}
