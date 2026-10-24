// Días de la semana de una rutina. Los números son los de la app: 0 = domingo … 6 = sábado.

export const WEEK = [
  { n: 1, short: 'Lun', long: 'lunes' },
  { n: 2, short: 'Mar', long: 'martes' },
  { n: 3, short: 'Mié', long: 'miércoles' },
  { n: 4, short: 'Jue', long: 'jueves' },
  { n: 5, short: 'Vie', long: 'viernes' },
  { n: 6, short: 'Sáb', long: 'sábado' },
  { n: 0, short: 'Dom', long: 'domingo' },
] as const

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** [1, 3, 5] → "Lunes, miércoles y viernes" · [1..5] → "Lunes a viernes" · todos → "Todos los días". */
export function daysText(days: number[]): string {
  const set = new Set(days)
  const list = WEEK.filter((d) => set.has(d.n))
  if (list.length === 0) return ''
  if (list.length === 7) return 'Todos los días'
  if (list.length >= 3 && list.every((d, i) => i === 0 || d.n === list[i - 1].n + 1) && list[list.length - 1].n !== 0)
    return `${cap(list[0].long)} a ${list[list.length - 1].long}`
  const names = list.map((d) => d.long)
  const text = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`
  return cap(text)
}

/** "Lun · Jue" para los botones chicos. */
export const daysShort = (days: number[]) => WEEK.filter((d) => days.includes(d.n)).map((d) => d.short).join(' · ')
