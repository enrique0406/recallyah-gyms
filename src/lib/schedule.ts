// Horario de una sede, en tres bloques que un dueño entiende de un vistazo.

export interface DayHours {
  open: boolean
  from: string
  to: string
}
export interface Schedule {
  weekdays: DayHours
  saturday: DayHours
  sunday: DayHours
}

export const DEFAULT_SCHEDULE: Schedule = {
  weekdays: { open: true, from: '05:00', to: '21:00' },
  saturday: { open: true, from: '07:00', to: '14:00' },
  sunday: { open: false, from: '08:00', to: '12:00' },
}

/** Horas cada media hora, de 4:00 a 0:00. */
export const TIMES: string[] = [...Array.from({ length: 40 }, (_, i) => `${String(4 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`), '00:00']

export const timeLabel = (t: string) => `${Number(t.slice(0, 2))}:${t.slice(3)}`

export const SERVICES = ['Pesas y máquinas', 'Cardio', 'Zona funcional', 'Clases grupales', 'Entrenador personal', 'Regaderas', 'Casilleros', 'Parqueo', 'Aire acondicionado']

const span = (d: DayHours) => (d.open ? `${timeLabel(d.from)} a ${timeLabel(d.to)}` : 'cerrado')

/** Texto corto para mostrar y para el campo `hours` del servidor: "Lun a vie 5:00 a 21:00 · Sáb 7:00 a 14:00 · Dom cerrado". */
export function hoursText(s: Schedule): string {
  return [`Lun a vie ${span(s.weekdays)}`, `Sáb ${span(s.saturday)}`, `Dom ${span(s.sunday)}`].join(' · ')
}

/** Lee el horario guardado; si la sede es anterior a esta ficha, arranca con el predeterminado. */
export function readSchedule(raw: unknown): Schedule {
  const r = raw as Partial<Schedule> | null
  if (!r || typeof r !== 'object') return DEFAULT_SCHEDULE
  const pick = (d: Partial<DayHours> | undefined, fallback: DayHours): DayHours => ({
    open: typeof d?.open === 'boolean' ? d.open : fallback.open,
    from: typeof d?.from === 'string' ? d.from : fallback.from,
    to: typeof d?.to === 'string' ? d.to : fallback.to,
  })
  return {
    weekdays: pick(r.weekdays, DEFAULT_SCHEDULE.weekdays),
    saturday: pick(r.saturday, DEFAULT_SCHEDULE.saturday),
    sunday: pick(r.sunday, DEFAULT_SCHEDULE.sunday),
  }
}
