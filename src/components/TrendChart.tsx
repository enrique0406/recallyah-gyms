import { useId, useMemo, useState } from 'react'
import { shortDate } from '../lib/format'

// Evolución de UNA medida en el tiempo. Peso y % de grasa van en gráficas
// separadas (nunca doble eje: dos escalas en una gráfica confunden a cualquiera).
// Una sola serie → sin leyenda; el título la nombra. Solo se rotula el último
// valor; el resto aparece al pasar el mouse o el dedo.

const W = 520
const H = 170
const PAD = { top: 18, right: 88, bottom: 30, left: 44 }

export default function TrendChart({ title, unit, points }: { title: string; unit: string; points: Array<{ date: string; value: number }> }) {
  const [hover, setHover] = useState<number | null>(null)
  const clip = useId()

  const geo = useMemo(() => {
    if (points.length === 0) return null
    const vals = points.map((p) => p.value)
    let lo = Math.min(...vals)
    let hi = Math.max(...vals)
    const span = Math.max(hi - lo, Math.abs(hi) * 0.04, 1)
    lo = Math.floor(lo - span * 0.25)
    hi = Math.ceil(hi + span * 0.25)
    const t0 = Date.parse(points[0].date)
    const t1 = Date.parse(points[points.length - 1].date)
    const iw = W - PAD.left - PAD.right
    const ih = H - PAD.top - PAD.bottom
    const x = (d: string) => (t1 === t0 ? PAD.left + iw / 2 : PAD.left + ((Date.parse(d) - t0) / (t1 - t0)) * iw)
    const y = (v: number) => PAD.top + (1 - (v - lo) / (hi - lo)) * ih
    const ticks = [lo, (lo + hi) / 2, hi]
    return { x, y, ticks, xy: points.map((p) => ({ ...p, cx: x(p.date), cy: y(p.value) })) }
  }, [points])

  if (!geo) return null
  const last = geo.xy[geo.xy.length - 1]
  const first = geo.xy[0]
  const diff = last.value - first.value
  const h = hover !== null ? geo.xy[hover] : null
  const fmt = (v: number) => v.toLocaleString('es', { maximumFractionDigits: 1 })

  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const r = e.currentTarget.ownerSVGElement!.getBoundingClientRect()
    const px = ((e.clientX - r.left) / r.width) * W
    let best = 0
    geo.xy.forEach((p, i) => {
      if (Math.abs(p.cx - px) < Math.abs(geo.xy[best].cx - px)) best = i
    })
    setHover(best)
  }

  return (
    <figure className="panel m-0 p-5">
      <figcaption className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-lg font-bold">{title}</span>
        {geo.xy.length > 1 && (
          <span className="flex items-baseline gap-1.5">
            {diff === 0 ? (
              <strong className="text-lg">Sin cambios</strong>
            ) : (
              <>
                <span className="text-ink-2">{diff > 0 ? 'Subió' : 'Bajó'}</span>
                <strong className="text-xl tabular-nums">
                  {fmt(Math.abs(diff))} {unit}
                </strong>
              </>
            )}
            <span className="text-ink-3">desde el {shortDate(first.date)}</span>
          </span>
        )}
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full touch-none" role="img" aria-label={`${title}: último valor ${fmt(last.value)} ${unit}`}>
        <defs>
          <clipPath id={clip}>
            <rect x={0} y={0} width={W} height={H} />
          </clipPath>
        </defs>
        {geo.ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={geo.y(t)} y2={geo.y(t)} stroke="var(--line)" />
            <text x={PAD.left - 8} y={geo.y(t) + 5} textAnchor="end" fontSize="14" fill="var(--ink-3)">
              {fmt(t)}
            </text>
          </g>
        ))}
        <text x={first.cx} y={H - 8} textAnchor="start" fontSize="14" fill="var(--ink-3)">
          {shortDate(first.date)}
        </text>
        {geo.xy.length > 1 && (
          <text x={last.cx} y={H - 8} textAnchor="end" fontSize="14" fill="var(--ink-3)">
            {shortDate(last.date)}
          </text>
        )}

        <g clipPath={`url(#${clip})`}>
          <polyline points={geo.xy.map((p) => `${p.cx},${p.cy}`).join(' ')} fill="none" stroke="var(--ink)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {geo.xy.map((p, i) => (
            <circle key={i} cx={p.cx} cy={p.cy} r={i === hover ? 6 : 4.5} fill="var(--ink)" stroke="var(--surface)" strokeWidth={2} />
          ))}
        </g>

        {/* Rótulo directo del último valor */}
        <text x={last.cx + 12} y={last.cy + 6} fontSize="17" fontWeight={700} fill="var(--ink)">
          {fmt(last.value)} {unit}
        </text>

        {h && (
          <g pointerEvents="none">
            <line x1={h.cx} x2={h.cx} y1={PAD.top} y2={H - PAD.bottom} stroke="var(--ink-3)" strokeDasharray="3 3" />
            <g transform={`translate(${Math.min(Math.max(h.cx - 62, 2), W - 126)}, 0)`}>
              <rect width={124} height={42} rx={10} fill="var(--ink)" />
              <text x={62} y={17} textAnchor="middle" fontSize="12" fill="var(--surface)" opacity={0.7}>
                {shortDate(h.date)}
              </text>
              <text x={62} y={34} textAnchor="middle" fontSize="15" fontWeight={700} fill="var(--surface)">
                {fmt(h.value)} {unit}
              </text>
            </g>
          </g>
        )}

        <rect x={0} y={0} width={W} height={H} fill="transparent" onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)} />
      </svg>
    </figure>
  )
}
