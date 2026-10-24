import type { ReactNode } from 'react'
import { useSession } from '../data/session'
import { useLoad } from './ui'
import * as api from '../lib/api'
import { longDate, todayKey } from '../lib/format'

const WEEKDAY_NAMES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']

export function greeting(): string {
  const h = new Date().getHours()
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'
}

/** Fecha de hoy para el encabezado: "Jueves, 15 de octubre de 2026". */
export function todayLine(): string {
  const s = `${WEEKDAY_NAMES[new Date().getDay()]}, ${longDate(todayKey(), true)}`
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/**
 * Encabezado del tablero: saludo según la hora ("Buenas tardes, Ana") con la
 * fecha de hoy debajo, o un título fijo; las acciones van a la derecha.
 */
export default function BoardHeader({ title, subtitle, children }: { title?: ReactNode; subtitle?: ReactNode; children?: ReactNode }) {
  const { name, gym } = useSession()
  // Al dueño se le saluda con el nombre que puso en "Mi gimnasio" (la cuenta
  // puede tener un nombre de usuario cualquiera).
  const settings = useLoad(() => (title ? Promise.resolve(null) : api.settings()), [title])
  const owner = gym?.role === 'OWNER' ? settings.data?.ownerName : null
  const first = (owner || name)?.split(' ')[0]
  return (
    <header className="mb-7 flex items-start justify-between gap-3 max-sm:mb-5">
      <div className="min-w-0">
        <h1 className="max-sm:text-[1.55rem]">{title ?? `${greeting()}${first ? `, ${first}` : ''}`}</h1>
        <p className="mt-1.5 text-[0.95rem] text-ink-2 max-sm:text-[0.86rem]">{subtitle ?? todayLine()}</p>
      </div>
      {children && <div className="board-actions flex shrink-0 flex-wrap items-center justify-end gap-2">{children}</div>}
    </header>
  )
}
