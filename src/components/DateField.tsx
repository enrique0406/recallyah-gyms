import { useEffect, useId, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { longDate, todayKey } from '../lib/format'

const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
const DOW = ['L', 'K', 'M', 'J', 'V', 'S', 'D']

const key = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`

interface Props {
  label: string
  /** "YYYY-MM-DD" o vacío. */
  value: string
  /** Mismo contrato que un <input>: `e.target.value`. */
  onChange: (e: { target: { value: string } }) => void
  min?: string
  max?: string
  required?: boolean
  hint?: string
}

/**
 * Campo de fecha en HTML + CSS puro (sin el selector del navegador): un botón
 * grande con la fecha escrita en palabras y, al tocarlo, un calendario de un
 * mes con selectores de mes y año (para fechas de nacimiento).
 */
export default function DateField({ label, value, onChange, min, max, required, hint }: Props) {
  const id = useId()
  const box = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const today = todayKey()
  const base = value || (max && max < today ? max : today)
  const [view, setView] = useState(() => ({ y: Number(base.slice(0, 4)), m: Number(base.slice(5, 7)) - 1 }))

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const toggle = () => {
    if (!open) setView({ y: Number(base.slice(0, 4)), m: Number(base.slice(5, 7)) - 1 })
    setOpen((o) => !o)
  }
  const pick = (k: string) => {
    onChange({ target: { value: k } })
    setOpen(false)
  }
  const move = (n: number) => setView(({ y, m }) => ({ y: m + n < 0 ? y - 1 : m + n > 11 ? y + 1 : y, m: (m + n + 12) % 12 }))

  const first = new Date(view.y, view.m, 1)
  const lead = (first.getDay() + 6) % 7 // semana empieza en lunes
  const days = new Date(view.y, view.m + 1, 0).getDate()
  const thisYear = new Date().getFullYear()
  const years = Array.from({ length: 111 }, (_, i) => thisYear + 5 - i)
  const off = (k: string) => (min !== undefined && k < min) || (max !== undefined && k > max)

  return (
    <div className="field datefield" ref={box}>
      <span id={id}>
        {label}
        {required && <span className="text-late"> *</span>}
      </span>
      <button type="button" className="input datefield-btn" aria-labelledby={id} aria-expanded={open} onClick={toggle}>
        <span className={value ? '' : 'text-ink-3'}>{value ? longDate(value, true) : 'Elegir fecha'}</span>
        <CalendarDays size={22} aria-hidden />
      </button>
      {hint && <small>{hint}</small>}

      {open && (
        <div className="datefield-pop" role="dialog" aria-label={`Calendario: ${label}`}>
          <div className="datefield-head">
            <button type="button" className="datefield-nav" onClick={() => move(-1)} aria-label="Mes anterior">
              <ChevronLeft size={24} aria-hidden />
            </button>
            <select aria-label="Mes" value={view.m} onChange={(e) => setView((v) => ({ ...v, m: Number(e.target.value) }))}>
              {MONTHS.map((n, i) => (
                <option key={n} value={i}>
                  {n}
                </option>
              ))}
            </select>
            <select aria-label="Año" value={view.y} onChange={(e) => setView((v) => ({ ...v, y: Number(e.target.value) }))}>
              {(years.includes(view.y) ? years : [view.y, ...years]).map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <button type="button" className="datefield-nav" onClick={() => move(1)} aria-label="Mes siguiente">
              <ChevronRight size={24} aria-hidden />
            </button>
          </div>

          <div className="datefield-grid" role="grid">
            {DOW.map((d, i) => (
              <span key={i} className="datefield-dow">
                {d}
              </span>
            ))}
            {Array.from({ length: lead }, (_, i) => (
              <span key={`e${i}`} />
            ))}
            {Array.from({ length: days }, (_, i) => {
              const k = key(view.y, view.m, i + 1)
              return (
                <button
                  key={k}
                  type="button"
                  className="datefield-day"
                  disabled={off(k)}
                  aria-pressed={k === value}
                  aria-current={k === today ? 'date' : undefined}
                  onClick={() => pick(k)}
                >
                  {i + 1}
                </button>
              )
            })}
          </div>

          <div className="datefield-foot">
            {!off(today) && (
              <button type="button" className="btn btn-link" onClick={() => pick(today)}>
                Hoy
              </button>
            )}
            {!required && value && (
              <button type="button" className="btn btn-link" onClick={() => pick('')}>
                Borrar
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
