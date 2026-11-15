import type { MuscleGroup, PayStatus, Role } from './api'

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

/** "2026-10-14" → "14 de octubre de 2026" (sin año si es el actual). */
export function longDate(day: string | null | undefined, withYear = false): string {
  if (!day) return '—'
  const [y, m, d] = day.slice(0, 10).split('-').map(Number)
  const sameYear = y === new Date().getFullYear()
  return `${d} de ${MONTHS[m - 1]}${withYear || !sameYear ? ` de ${y}` : ''}`
}

export function shortDate(day: string): string {
  const [, m, d] = day.slice(0, 10).split('-').map(Number)
  return `${d} ${MONTHS_SHORT[m - 1]}`
}

export function todayKey(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function addMonthsKey(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number)
  const t = new Date(y, m - 1 + n, 1)
  const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate()
  t.setDate(Math.min(d, last))
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`
}

export function addDaysKey(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number)
  const t = new Date(y, m - 1, d + n)
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`
}

export const DURATION_LABEL: Record<'DAY' | 'MONTHLY' | 'QUARTERLY' | 'YEARLY', string> = {
  DAY: 'Por día',
  MONTHLY: 'Mensual',
  QUARTERLY: 'Trimestral',
  YEARLY: 'Anual',
}

/** Nuevo "pagado hasta" al sumar la duración de un plan (igual que el servidor). */
export function dueAfterPlanKey(day: string, duration: 'DAY' | 'MONTHLY' | 'QUARTERLY' | 'YEARLY'): string {
  if (duration === 'DAY') return addDaysKey(day, 1)
  if (duration === 'QUARTERLY') return addMonthsKey(day, 3)
  if (duration === 'YEARLY') return addMonthsKey(day, 12)
  return addMonthsKey(day, 1)
}

export const PAY_METHODS = ['Efectivo', 'SINPE', 'Tarjeta'] as const

export function daysUntil(day: string): number {
  const [y, m, d] = day.split('-').map(Number)
  const [ty, tm, td] = todayKey().split('-').map(Number)
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(ty, tm - 1, td)) / 86_400_000)
}

/** Frase corta del vencimiento: "Vence hoy", "Venció hace 3 días", "Vence en 5 días". */
export function dueText(dueDate: string): string {
  const n = daysUntil(dueDate)
  if (n === 0) return 'Vence hoy'
  if (n === 1) return 'Vence mañana'
  if (n === -1) return 'Venció ayer'
  if (n < 0) return `Venció hace ${-n} días`
  if (n <= 7) return `Vence en ${n} días`
  return `Pagado hasta el ${longDate(dueDate)}`
}

export const STATUS_LABEL: Record<PayStatus, string> = {
  ok: 'Al día',
  soon: 'Por vencer',
  overdue: 'Vencido',
}

export const MUSCLE_LABEL: Record<MuscleGroup, string> = {
  CHEST: 'Pecho',
  BACK: 'Espalda',
  LEGS: 'Pierna',
  SHOULDERS: 'Hombro',
  ARMS: 'Brazo',
  CORE: 'Abdomen',
  CARDIO: 'Cardio',
  FULL_BODY: 'Full body',
}
export const MUSCLES = Object.keys(MUSCLE_LABEL) as MuscleGroup[]

export const ROLE_LABEL: Record<Role, string> = {
  OWNER: 'Dueño',
  MANAGER: 'Encargado',
  TRAINER: 'Entrenador',
}

export const ROLE_HELP: Record<Role, string> = {
  OWNER: 'Puede hacer todo',
  MANAGER: 'Todo menos borrar',
  TRAINER: 'Rutinas y medidas, sin pagos',
}

const CRC = new Intl.NumberFormat('es-CR', { maximumFractionDigits: 0 })

/** 25000 → "₡25 000". */
export function colones(n: number | null | undefined): string {
  return n == null ? '—' : `₡${CRC.format(n)}`
}

/** "₡25 000" / "25.000" / "25000" → 25000; vacío o inválido → null. */
export function parseColones(s: string): number | null {
  const digits = s.replace(/[^\d]/g, '')
  return digits ? Number(digits) : null
}

export function restText(sec: number): string {
  if (sec < 60) return `${sec} s`
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return s ? `${m} min ${s} s` : `${m} min`
}
