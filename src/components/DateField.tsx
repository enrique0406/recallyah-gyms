import { useEffect, useId, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { addDaysKey, addMonthsKey, longDate, todayKey } from '../lib/format'

const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
const DOW = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
const YEARS_PER_PAGE = 12

const key = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`

/** Nivel del calendario: días del mes, los 12 meses del año, o una grilla de años. */
type Mode = 'days' | 'months' | 'years'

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
  /** Días ("YYYY-MM-DD") a marcar con un punto, p. ej. los que ya tienen medición. */
  marked?: string[]
}

/**
 * Campo de fecha en HTML + CSS puro (sin el selector del navegador ni un
 * <select>): un botón con la fecha en palabras y, al tocarlo, un calendario
 * propio. Elegir mes o año también es a mano (grillas de botones, no
 * selects): tocando el encabezado se entra a "meses" y de ahí a "años",
 * igual que elegir un día.
 */
export default function DateField({ label, value, onChange, min, max, required, hint, marked }: Props) {
  const id = useId()
  const box = useRef<HTMLDivElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<Mode>('days')
  const [yearsFrom, setYearsFrom] = useState(0)
  const today = todayKey()
  const base = value || (max && max < today ? max : today)
  const [pos, setPos] = useState(() => ({ y: Number(base.slice(0, 4)), m: Number(base.slice(5, 7)) - 1 }))

  useEffect(() => {
    if (!open) return
    // "click" (no "mousedown"): un scroll arrastrando la página o la barra de
    // desplazamiento también empieza con un mousedown fuera del calendario, y
    // eso lo cerraba de inmediato sin que la persona tocara nada. "click" solo
    // se dispara si de verdad fue un clic/toque, no un arrastre para scrollear.
    const onDown = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('click', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('click', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  // Al abrirse (o cambiar de nivel: días → meses → años) el calendario puede
  // quedar tapado abajo de la pantalla; la página se corrige sola en vez de
  // obligar a buscarlo con el dedo.
  useEffect(() => {
    if (open) pop.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [open, mode])

  const toggle = () => {
    if (!open) {
      setPos({ y: Number(base.slice(0, 4)), m: Number(base.slice(5, 7)) - 1 })
      setMode('days')
    }
    setOpen((o) => !o)
  }
  const pick = (k: string) => {
    onChange({ target: { value: k } })
    setOpen(false)
  }
  const moveMonth = (n: number) => setPos(({ y, m }) => ({ y: m + n < 0 ? y - 1 : m + n > 11 ? y + 1 : y, m: (m + n + 12) % 12 }))

  const openMonths = () => setMode('months')
  const openYears = () => {
    setYearsFrom(pos.y - (pos.y % YEARS_PER_PAGE))
    setMode('years')
  }
  const pickMonth = (m: number) => {
    setPos((p) => ({ ...p, m }))
    setMode('days')
  }
  const pickYear = (y: number) => {
    setPos((p) => ({ ...p, y }))
    setMode('months')
  }

  const first = new Date(pos.y, pos.m, 1)
  const lead = (first.getDay() + 6) % 7 // semana empieza en lunes
  const daysInMonth = new Date(pos.y, pos.m + 1, 0).getDate()
  const markedSet = new Set((marked ?? []).map((d) => d.slice(0, 10)))
  const off = (k: string) => (min !== undefined && k < min) || (max !== undefined && k > max)

  return (
    <div className={`field datefield ${open ? 'is-open' : ''}`} ref={box}>
      <span id={id}>
        {label}
        {required && <span className="text-late"> *</span>}
      </span>
      <button type="button" className="input datefield-btn" aria-labelledby={id} aria-expanded={open} onClick={toggle}>
        <span className={value ? '' : 'text-ink-3'}>{value ? longDate(value, true) : 'Elegir fecha'}</span>
        <CalendarDays size={20} className="datefield-icon" aria-hidden />
      </button>
      {hint && <small>{hint}</small>}

      {open && (
        <div className="datefield-pop" role="dialog" aria-label={`Calendario: ${label}`} ref={pop}>
          {mode === 'days' && (
            <div className="datefield-head">
              <button type="button" className="datefield-nav" onClick={() => moveMonth(-1)} aria-label="Mes anterior">
                <ChevronLeft size={22} aria-hidden />
              </button>
              <button type="button" className="datefield-title" onClick={openMonths}>
                {MONTHS[pos.m]} {pos.y}
              </button>
              <button type="button" className="datefield-nav" onClick={() => moveMonth(1)} aria-label="Mes siguiente">
                <ChevronRight size={22} aria-hidden />
              </button>
            </div>
          )}
          {mode === 'months' && (
            <div className="datefield-head">
              <button type="button" className="datefield-nav" onClick={() => setPos((p) => ({ ...p, y: p.y - 1 }))} aria-label="Año anterior">
                <ChevronLeft size={22} aria-hidden />
              </button>
              <button type="button" className="datefield-title" onClick={openYears}>
                {pos.y}
              </button>
              <button type="button" className="datefield-nav" onClick={() => setPos((p) => ({ ...p, y: p.y + 1 }))} aria-label="Año siguiente">
                <ChevronRight size={22} aria-hidden />
              </button>
            </div>
          )}
          {mode === 'years' && (
            <div className="datefield-head">
              <button type="button" className="datefield-nav" onClick={() => setYearsFrom((y) => y - YEARS_PER_PAGE)} aria-label="Años anteriores">
                <ChevronLeft size={22} aria-hidden />
              </button>
              <span className="datefield-title datefield-title-static">
                {yearsFrom} – {yearsFrom + YEARS_PER_PAGE - 1}
              </span>
              <button type="button" className="datefield-nav" onClick={() => setYearsFrom((y) => y + YEARS_PER_PAGE)} aria-label="Años siguientes">
                <ChevronRight size={22} aria-hidden />
              </button>
            </div>
          )}

          {mode === 'days' && (
            <div className="datefield-grid" role="grid">
              {DOW.map((d, i) => (
                <span key={i} className="datefield-dow">
                  {d}
                </span>
              ))}
              {Array.from({ length: lead }, (_, i) => (
                <span key={`e${i}`} />
              ))}
              {Array.from({ length: daysInMonth }, (_, i) => {
                const k = key(pos.y, pos.m, i + 1)
                return (
                  <button
                    key={k}
                    type="button"
                    className="datefield-day"
                    disabled={off(k)}
                    aria-pressed={k === value}
                    aria-current={k === today ? 'date' : undefined}
                    data-marked={markedSet.has(k) ? 'true' : undefined}
                    title={markedSet.has(k) ? 'Ya hay una medición este día' : undefined}
                    onClick={() => pick(k)}
                  >
                    {i + 1}
                  </button>
                )
              })}
            </div>
          )}

          {mode === 'months' && (
            <div className="datefield-grid-months">
              {MONTHS.map((n, i) => (
                <button key={n} type="button" className="datefield-cell" aria-pressed={i === pos.m} onClick={() => pickMonth(i)}>
                  {n.slice(0, 3)}
                </button>
              ))}
            </div>
          )}

          {mode === 'years' && (
            <div className="datefield-grid-years">
              {Array.from({ length: YEARS_PER_PAGE }, (_, i) => yearsFrom + i).map((y) => (
                <button key={y} type="button" className="datefield-cell" aria-pressed={y === pos.y} onClick={() => pickYear(y)}>
                  {y}
                </button>
              ))}
            </div>
          )}

          {mode === 'days' && (
            <div className="datefield-foot">
              {[
                ['Hoy', today],
                ['Hace 1 semana', addDaysKey(today, -7)],
                ['Hace 1 mes', addMonthsKey(today, -1)],
              ].map(([t, k]) =>
                off(k) ? null : (
                  <button key={t} type="button" className="btn btn-link" onClick={() => pick(k)}>
                    {t}
                  </button>
                ),
              )}
              {!required && value && (
                <button type="button" className="btn btn-link" onClick={() => pick('')}>
                  Borrar
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
