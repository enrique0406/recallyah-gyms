import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { AlertCircle, ArrowDownRight, ArrowUpRight, Inbox, Minus, RotateCw } from 'lucide-react'

// Piezas del tablero (Inicio, Estadísticas, Visitas, Ingresos…): tarjeta,
// métrica, lista con sus estados (carga / vacío / error) y gráficas en SVG.
// Todo con los tokens de index.css, así sirve igual en claro y oscuro.

// ── Card ─────────────────────────────────────────────────────────────────────

export function Card({
  title,
  subtitle,
  action,
  children,
  className = '',
  pad = true,
  delay = 0,
}: {
  title?: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
  pad?: boolean
  /** Escalonado de la animación de entrada, en ms. */
  delay?: number
}) {
  return (
    <section className={`card flex min-w-0 flex-col ${className}`} style={{ animationDelay: `${delay}ms` }}>
      {(title || action) && (
        <header className="flex items-start justify-between gap-3 px-6 pb-1 pt-5 max-md:px-4 max-md:pt-4">
          <div className="min-w-0">
            {title && <h2>{title}</h2>}
            {subtitle && <p className="mt-0.5 text-[0.86rem] text-ink-2">{subtitle}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      <div className={`flex min-h-0 flex-1 flex-col ${pad ? 'px-6 pb-6 pt-3 max-md:px-4 max-md:pb-4' : ''}`}>{children}</div>
    </section>
  )
}

// ── Delta (cambio vs. período anterior) ──────────────────────────────────────

/**
 * `pct` es el cambio en %. `goodWhenDown` invierte el color: que bajen las
 * membresías vencidas es bueno aunque la flecha apunte abajo.
 */
export function Delta({ pct, goodWhenDown = false, suffix = 'vs. período anterior' }: { pct: number; goodWhenDown?: boolean; suffix?: string | null }) {
  const flat = Math.abs(pct) < 0.05
  const up = pct > 0
  const good = flat ? null : up !== goodWhenDown
  const Icon = flat ? Minus : up ? ArrowUpRight : ArrowDownRight
  const cls = good === null ? 'delta-flat' : good ? 'delta-up' : 'delta-down'
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span className={`delta ${cls}`}>
        <Icon size={12} strokeWidth={2.5} aria-hidden />
        {flat ? '0%' : `${up ? '+' : '−'}${Math.abs(pct).toLocaleString('es-CR', { maximumFractionDigits: 1 })}%`}
      </span>
      {suffix && <span className="text-[0.78rem] text-ink-3 max-sm:hidden">{suffix}</span>}
    </span>
  )
}

// ── MetricCard ───────────────────────────────────────────────────────────────

export function MetricCard({
  label,
  value,
  delta,
  goodWhenDown,
  icon,
  tone = 'default',
  hint,
  onClick,
  loading,
  delay = 0,
  size = 'md',
  color,
}: {
  label: string
  value: ReactNode
  delta?: number
  goodWhenDown?: boolean
  icon?: ReactNode
  /** `alert`: acento de alerta (borde y número en rojo) para lo que pide acción. */
  tone?: 'default' | 'alert'
  hint?: ReactNode
  onClick?: () => void
  loading?: boolean
  delay?: number
  /** `sm`: número más chico, para las cuadrículas de KPIs. */
  size?: 'md' | 'sm'
  /** Color del ícono (variable `--c-*`, ej. `azul`). Sin él, gris neutro. */
  color?: string
}) {
  const alert = tone === 'alert'
  const sm = size === 'sm'
  const body = (
    <>
      <div className="flex items-center gap-3">
        {icon && (
          <span
            className={`metric-icon ${sm ? 'metric-icon-sm' : ''} ${alert ? 'bg-late-soft text-late' : color ? '' : 'bg-sunk text-ink-2'}`}
            style={color && !alert ? ({ '--mc': `var(--c-${color})` } as CSSProperties) : undefined}
            aria-hidden
          >
            {icon}
          </span>
        )}
        <span className={`font-semibold leading-tight text-ink ${sm ? 'text-[0.95rem]' : 'text-[1.2rem] max-sm:text-[1rem]'}`}>{label}</span>
      </div>
      {loading ? (
        <>
          <div className="skeleton mt-4 h-9 w-28" />
          <div className="skeleton mt-3 h-4 w-40" />
        </>
      ) : (
        <>
          <div
            className={`mt-3 font-semibold leading-none tracking-[-0.03em] tabular-nums ${sm ? 'truncate text-[1.6rem]' : 'text-[3rem] max-sm:text-[2.2rem]'} ${alert ? 'text-late' : 'text-ink'}`}
          >
            {value}
          </div>
          <div className={`flex min-h-[22px] flex-wrap items-center gap-2 ${sm ? 'mt-2' : 'mt-3'}`}>
            {delta !== undefined && <Delta pct={delta} goodWhenDown={goodWhenDown} suffix={sm ? null : undefined} />}
            {hint && delta === undefined && <span className="text-[1rem] text-ink-2">{hint}</span>}
          </div>
          {hint && delta !== undefined && <div className="mt-1.5 text-[1rem] text-ink-2 max-sm:hidden">{hint}</div>}
        </>
      )}
    </>
  )
  const cls = `card flex min-w-0 flex-col text-left ${sm ? 'p-4' : 'p-5 max-sm:p-4'} ${onClick ? 'card-hover' : ''} ${alert ? 'ring-1 ring-inset ring-[color-mix(in_srgb,var(--late)_28%,transparent)]' : ''}`
  return onClick ? (
    <button className={`${cls} w-full border-0 font-[inherit] text-[inherit]`} style={{ animationDelay: `${delay}ms` }} onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className={cls} style={{ animationDelay: `${delay}ms` }}>
      {body}
    </div>
  )
}

// ── Estados de un panel ──────────────────────────────────────────────────────

export function SkeletonRows({ rows = 4, avatar = false }: { rows?: number; avatar?: boolean }) {
  return (
    <div className="flex flex-col" role="status" aria-label="Cargando">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 border-t border-line py-3.5 first:border-t-0">
          {avatar && <div className="skeleton h-9 w-9 shrink-0 !rounded-full" />}
          <div className="flex flex-1 flex-col gap-2">
            <div className="skeleton h-3.5" style={{ width: `${55 + ((i * 17) % 35)}%` }} />
            <div className="skeleton h-3 w-24" />
          </div>
          <div className="skeleton h-6 w-16" />
        </div>
      ))}
    </div>
  )
}

export function PanelEmpty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 py-10 text-center">
      <span className="grid h-11 w-11 place-items-center rounded-full bg-sunk text-ink-3">
        <Inbox size={20} aria-hidden />
      </span>
      <p className="font-semibold">{title}</p>
      {children && <p className="max-w-xs text-[0.88rem] text-ink-2">{children}</p>}
    </div>
  )
}

export function PanelError({ text = 'No se pudo cargar.', onRetry }: { text?: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 py-10 text-center" role="alert">
      <span className="grid h-11 w-11 place-items-center rounded-full bg-late-soft text-late">
        <AlertCircle size={20} aria-hidden />
      </span>
      <p className="font-semibold">{text}</p>
      {onRetry && (
        <button className="btn btn-sm" onClick={onRetry}>
          <RotateCw size={14} aria-hidden />
          Intentar de nuevo
        </button>
      )}
    </div>
  )
}

// ── ListPanel ────────────────────────────────────────────────────────────────

/**
 * Tarjeta con una lista: maneja sola los estados de carga (esqueleto), vacío y
 * error, así cada pantalla solo dice cómo se dibuja una fila.
 */
export function ListPanel<T>({
  title,
  subtitle,
  action,
  items,
  loading,
  error,
  onRetry,
  renderItem,
  keyOf,
  emptyTitle,
  emptyText,
  avatarSkeleton,
  className = '',
  delay = 0,
  footer,
}: {
  title: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
  items: T[] | null
  loading?: boolean
  error?: string | null
  onRetry?: () => void
  renderItem: (item: T) => ReactNode
  keyOf: (item: T) => string
  emptyTitle: string
  emptyText?: ReactNode
  avatarSkeleton?: boolean
  className?: string
  delay?: number
  footer?: ReactNode
}) {
  return (
    <Card title={title} subtitle={subtitle} action={action} className={className} delay={delay}>
      {error ? (
        <PanelError text={error} onRetry={onRetry} />
      ) : loading || !items ? (
        <SkeletonRows avatar={avatarSkeleton} />
      ) : items.length === 0 ? (
        <PanelEmpty title={emptyTitle}>{emptyText}</PanelEmpty>
      ) : (
        <ul className="m-0 list-none p-0">
          {items.map((it) => (
            <li key={keyOf(it)} className="border-t border-line first:border-t-0">
              {renderItem(it)}
            </li>
          ))}
        </ul>
      )}
      {footer && !error && !loading && items && items.length > 0 && <div className="mt-3">{footer}</div>}
    </Card>
  )
}

// ── Avatar ───────────────────────────────────────────────────────────────────

const TONES = ['var(--c-navy)', 'var(--c-coral)', 'var(--c-dorado)', 'var(--c-azul)', 'var(--c-verde)', 'var(--c-gko)']

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')
  let h = 0
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return (
    <span className="avatar" style={{ width: size, height: size, ['--tone' as string]: TONES[h % TONES.length] }} aria-hidden>
      {initials}
    </span>
  )
}

// ── Gráficas ─────────────────────────────────────────────────────────────────

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [w, setW] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

function niceMax(v: number): number {
  if (v <= 0) return 1
  const p = 10 ** Math.floor(Math.log10(v))
  const n = v / p
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p
}

export interface Series {
  name: string
  values: number[]
  /** Serie de comparación (período anterior): punteada y gris. */
  muted?: boolean
}

/**
 * Gráfica de líneas o barras. Sin librerías: SVG medido al ancho real del
 * contenedor (el texto no se deforma). Al pasar el cursor muestra los valores.
 */
export function Chart({
  type = 'line',
  labels,
  series,
  height = 220,
  format = (v) => v.toLocaleString('es-CR'),
  loading,
  error,
  onRetry,
  emptyText = 'Sin datos en este rango.',
}: {
  type?: 'line' | 'bar'
  labels: string[]
  series: Series[]
  height?: number
  format?: (v: number) => string
  loading?: boolean
  error?: string | null
  onRetry?: () => void
  emptyText?: string
}) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const gid = useId().replace(/:/g, '')

  const n = labels.length
  const pad = { top: 12, right: 8, bottom: 26, left: 44 }
  const W = Math.max(width, 200)
  const H = height
  const iw = W - pad.left - pad.right
  const ih = H - pad.top - pad.bottom
  const max = useMemo(() => niceMax(Math.max(0, ...series.flatMap((s) => s.values))), [series])
  const ticks = [0, 0.5, 1].map((t) => t * max)
  const step = n > 1 ? iw / (type === 'bar' ? n : n - 1) : iw
  const x = (i: number) => pad.left + (type === 'bar' ? step * i + step / 2 : n > 1 ? step * i : iw / 2)
  const y = (v: number) => pad.top + ih - (v / max) * ih
  const empty = n === 0 || series.every((s) => s.values.every((v) => v === 0))
  // Rótulos del eje X: uno cada ~64 px, para que no se encimen. El último solo
  // si queda lejos del anterior.
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 64))))
  const lastShown = Math.floor((n - 1) / every) * every
  const showLabel = (i: number) => i % every === 0 || (i === n - 1 && n - 1 - lastShown >= every * 0.7)

  if (error) return <PanelError text={error} onRetry={onRetry} />

  return (
    <div ref={ref} className="relative w-full" style={{ height: H }}>
      {loading ? (
        <div className="flex h-full items-end gap-2 pb-6 pl-11" role="status" aria-label="Cargando gráfica">
          {Array.from({ length: 12 }, (_, i) => (
            <div key={i} className="skeleton flex-1" style={{ height: `${30 + ((i * 37) % 60)}%` }} />
          ))}
        </div>
      ) : empty ? (
        <PanelEmpty title={emptyText} />
      ) : (
        width > 0 && (
          <svg width={W} height={H} role="img" aria-label={series.map((s) => s.name).join(' y ')} onMouseLeave={() => setHover(null)}>
            <defs>
              <linearGradient id={`fill-${gid}`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.18} />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
              </linearGradient>
            </defs>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={pad.left} x2={W - pad.right} y1={y(t)} y2={y(t)} stroke="var(--line)" />
                <text x={pad.left - 10} y={y(t) + 4} textAnchor="end" fontSize={11} fill="var(--ink-3)">
                  {compact(t)}
                </text>
              </g>
            ))}
            {labels.map((l, i) =>
              showLabel(i) ? (
                <text
                  key={i}
                  x={x(i)}
                  y={H - 6}
                  textAnchor={type === 'line' && i === n - 1 ? 'end' : type === 'line' && i === 0 ? 'start' : 'middle'}
                  fontSize={11}
                  fill="var(--ink-3)"
                >
                  {l}
                </text>
              ) : null,
            )}

            {type === 'bar'
              ? series.map((s, si) => {
                  const bw = Math.max(3, Math.min(28, (step * 0.62) / series.length))
                  return s.values.map((v, i) => {
                    const bx = x(i) - (bw * series.length) / 2 + bw * si
                    const h = Math.max(0, pad.top + ih - y(v))
                    return (
                      <rect
                        key={`${si}-${i}`}
                        x={bx + 1}
                        y={y(v)}
                        width={bw - 2}
                        height={h}
                        rx={Math.min(5, (bw - 2) / 2)}
                        fill={s.muted ? 'var(--line-strong)' : 'var(--accent)'}
                        opacity={hover === null || hover === i ? 1 : 0.45}
                        style={{ transition: 'opacity 0.15s' }}
                      />
                    )
                  })
                })
              : series.map((s, si) => {
                  // Una serie puede ser más corta que las etiquetas (hoy: hasta la hora actual).
                  const m = s.values.length
                  if (m === 0) return null
                  const pts = s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')
                  return (
                    <g key={si}>
                      {!s.muted && si === series.findIndex((q) => !q.muted) && (
                        <polygon points={`${x(0)},${y(0)} ${pts} ${x(m - 1)},${y(0)}`} fill={`url(#fill-${gid})`} />
                      )}
                      <polyline
                        points={pts}
                        fill="none"
                        stroke={s.muted ? 'var(--ink-3)' : 'var(--accent)'}
                        strokeWidth={s.muted ? 1.5 : 2.25}
                        strokeDasharray={s.muted ? '4 4' : undefined}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                    </g>
                  )
                })}

            {hover !== null && (
              <>
                {type === 'line' && <line x1={x(hover)} x2={x(hover)} y1={pad.top} y2={pad.top + ih} stroke="var(--line-strong)" />}
                {type === 'line' &&
                  series.map((s, si) =>
                    s.values[hover] === undefined ? null : (
                    <circle key={si} cx={x(hover)} cy={y(s.values[hover])} r={4} fill={s.muted ? 'var(--ink-3)' : 'var(--accent)'} stroke="var(--surface)" strokeWidth={2} />
                    ),
                  )}
              </>
            )}

            {/* Zonas de cursor, una por punto */}
            {labels.map((_, i) => (
              <rect
                key={i}
                x={x(i) - step / 2}
                y={pad.top}
                width={step}
                height={ih}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
                onTouchStart={() => setHover(i)}
              />
            ))}
          </svg>
        )
      )}

      {hover !== null && !loading && !empty && width > 0 && (
        <div
          className="pointer-events-none absolute top-0 z-10 min-w-[120px] rounded-xl bg-ink px-3 py-2 text-[0.8rem] text-bg shadow-[var(--shadow-pop)]"
          style={{ left: Math.min(Math.max(x(hover) - 60, 0), W - 140) }}
        >
          <div className="mb-1 opacity-70">{labels[hover]}</div>
          {series.map((s) => (
            <div key={s.name} className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5 opacity-80">
                <span className="inline-block h-2 w-2 rounded-full" style={{ background: s.muted ? 'var(--ink-3)' : 'var(--accent)' }} />
                {s.name}
              </span>
              <strong className="tabular-nums">{s.values[hover] === undefined ? '—' : format(s.values[hover])}</strong>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/** Leyenda simple para las gráficas con comparación. */
export function Legend({ items }: { items: Array<{ label: string; muted?: boolean }> }) {
  return (
    <div className="flex flex-wrap items-center gap-4 text-[0.8rem] text-ink-2">
      {items.map((it) => (
        <span key={it.label} className="flex items-center gap-1.5">
          <span
            className="inline-block h-[3px] w-4 rounded-full"
            style={{ background: it.muted ? 'repeating-linear-gradient(90deg, var(--ink-3) 0 4px, transparent 4px 7px)' : 'var(--accent)' }}
          />
          {it.label}
        </span>
      ))}
    </div>
  )
}

function compact(v: number): string {
  if (v >= 1_000_000) return `${(v / 1_000_000).toLocaleString('es-CR', { maximumFractionDigits: 1 })} M`
  if (v >= 1000) return `${(v / 1000).toLocaleString('es-CR', { maximumFractionDigits: 1 })} k`
  return String(Math.round(v))
}

// ── Selector segmentado ──────────────────────────────────────────────────────

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: Array<{ id: T; label: string }>; onChange: (v: T) => void; label: string }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}
