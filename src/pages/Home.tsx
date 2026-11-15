import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  CalendarClock,
  CalendarDays,
  Check,
  ChevronRight,
  CircleDollarSign,
  ClipboardList,
  CreditCard,
  HandCoins,
  RotateCw,
  UserCheck,
  Wallet,
} from 'lucide-react'
import { MetricCard } from '../components/board'
import BoardHeader from '../components/BoardHeader'
import WaButton from '../components/WaButton'
import { useSession } from '../data/session'
import { useSede } from '../data/sede'
import * as api from '../lib/api'
import { colones, dueText } from '../lib/format'
import { payReminder, waUrl } from '../lib/whatsapp'
import { timeText } from './classes/Classes'

// Hoy: guía de inicio mientras el gym está vacío y, con datos, lo que hay que atender.
const STEPS: Record<api.Onboarding['steps'][number]['key'], { label: string; help: string; to: string }> = {
  login: { label: 'Entrar al panel', help: 'Ya lo hizo.', to: '/' },
  info: { label: 'Completar los datos del gimnasio', help: 'Teléfono y horario.', to: '/mi-gimnasio' },
  plans: { label: 'Crear los planes', help: 'Por ejemplo “Mensual”, con su precio.', to: '/planes' },
  members: { label: 'Cargar a los clientes', help: 'Uno por uno o desde un Excel.', to: '/miembros/importar' },
  routine: { label: 'Crear una rutina', help: 'Una plantilla para asignar.', to: '/rutinas' },
  qr: { label: 'Identificar a sus clientes', help: 'Con el código QR, el cliente se vincula a su gimnasio desde la app.', to: '/mi-gimnasio?tab=config' },
}

export default function Home() {
  const nav = useNavigate()
  const { can, gym } = useSession()
  const [tick, setTick] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const [summary, setSummary] = useState<api.HomeSummary | null>(null)
  const [guide, setGuide] = useState<api.Onboarding | null>(null)
  const [classes, setClasses] = useState<api.GymClassRow[] | null>(null)
  const [due, setDue] = useState<api.Collections | null>(null)
  const { sedeId, branches } = useSede()
  const money = can('payments')
  const guideName = (sedeId && branches.find((b) => b.id === sedeId)?.name) || gym?.name || ''

  useEffect(() => {
    if (money) api.home(sedeId).then(setSummary).catch(() => setSummary(null))
    if (money) api.collections(sedeId).then(setDue).catch(() => setDue(null))
    if (can('plans:write')) api.onboarding(sedeId).then(setGuide).catch(() => setGuide(null))
    api.gymClasses('upcoming', sedeId).then(setClasses).catch(() => setClasses([]))
  }, [tick, money, can, sedeId])

  const busy = money && !summary
  const m = summary

  // Actualizar: muestra el skeleton al menos 1 s para que se note que recargó
  // (si no, el dato se reemplaza al instante y parece que no pasó nada).
  const refrescar = () => {
    if (refreshing) return
    setRefreshing(true)
    setTick((t) => t + 1)
    setTimeout(() => setRefreshing(false), 1000)
  }
  const cargando = busy || refreshing

  return (
    <>
      <BoardHeader>
        <button className="btn" onClick={refrescar} disabled={cargando}>
          <RotateCw size={17} className={cargando ? 'animate-spin' : ''} aria-hidden />
          <span className="max-sm:sr-only">Actualizar</span>
        </button>
      </BoardHeader>

      {guide && !guide.complete && <Guide guide={guide} gymName={guideName} />}

      {money && (
        <>
          <section aria-label="Resumen" className="mb-5 grid grid-cols-4 gap-3 max-xl:grid-cols-3 max-lg:grid-cols-2 max-sm:grid-cols-2">
            <MetricCard size="sm"
              label={`Vencen en ${m?.reminderDays ?? 7} días`}
              icon={<CalendarClock size={20} strokeWidth={2.2} />}
              color="dorado"
              value={m?.soon}
              loading={!m || refreshing}
              onClick={() => nav('/miembros?filtro=soon')}
            />
            <MetricCard size="sm"
              label="Por cobrar"
              icon={<HandCoins size={20} strokeWidth={2.2} />}
              color="coral"
              value={m && colones(m.toCollect)}
              hint="Vencidos y por vencer"
              loading={!m || refreshing}
              delay={40}
              onClick={() => nav('/miembros?filtro=overdue')}
            />
            <MetricCard size="sm"
              label="Ingreso esperado del mes"
              icon={<CircleDollarSign size={20} strokeWidth={2.2} />}
              color="verde"
              value={m && colones(m.expectedIncome)}
              hint="Según los planes de sus clientes"
              loading={!m || refreshing}
              delay={80}
            />
            <MetricCard size="sm" label="Clientes activos" icon={<UserCheck size={20} strokeWidth={2.2} />} color="verde" value={m?.total} loading={!m || refreshing} onClick={() => nav('/miembros')} />
            <MetricCard size="sm" label="Ingreso promedio" icon={<Wallet size={20} strokeWidth={2.2} />} color="dorado" value={m && colones(m.avgIncome)} hint="por cliente al mes" loading={!m || refreshing} delay={80} />
            <MetricCard size="sm" label="Pagaron este mes" icon={<CreditCard size={20} strokeWidth={2.2} />} color="gko" value={m?.paidThisMonth} loading={!m || refreshing} delay={120} />
            <MetricCard size="sm"
              label="Membresías vencidas"
              icon={<AlertTriangle size={20} strokeWidth={2.2} />}
              tone="alert"
              value={m?.overdue}
              loading={!m || refreshing}
              delay={160}
              onClick={() => nav('/miembros?filtro=overdue')}
            />
            <MetricCard size="sm"
              label="Clientes con rutina"
              icon={<ClipboardList size={20} strokeWidth={2.2} />}
              color="coral"
              value={m?.withRoutine}
              hint={m && `${m.total ? Math.round((m.withRoutine / m.total) * 100) : 0}% de los activos`}
              loading={!m || refreshing}
              delay={200}
              onClick={() => nav('/miembros?filtro=noroutine')}
            />
          </section>
        </>
      )}

      <div className="home-cols">
        {money && <Pending data={due} gymName={guideName} />}
        <Upcoming classes={classes} />
      </div>
    </>
  )
}

/** Guía de inicio: “X de 6”, cada paso lleva a su pantalla. */
function Guide({ guide, gymName }: { guide: api.Onboarding; gymName: string }) {
  return (
    <section className="panel mb-6 p-7 max-md:p-5" aria-label="Guía de inicio">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl">Empecemos con {gymName}</h2>
          <p className="mt-1 text-lg text-ink-2">Siga estos pasos y su gimnasio queda listo para trabajar.</p>
        </div>
        <div className="text-xl font-bold tabular-nums">
          {guide.done} de {guide.total}
        </div>
      </div>
      <div className="mt-4 h-3 overflow-hidden rounded-full bg-sunk" role="progressbar" aria-valuemin={0} aria-valuemax={guide.total} aria-valuenow={guide.done}>
        <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${(guide.done / guide.total) * 100}%` }} />
      </div>
      <ol className="m-0 mt-5 grid list-none gap-3 p-0">
        {guide.steps.map((s, i) => {
          const info = STEPS[s.key]
          const body = (
            <>
              <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-lg font-bold ${s.done ? 'bg-ok-soft text-ok' : 'bg-sunk text-ink-2'}`}>
                {s.done ? <Check size={22} strokeWidth={3} aria-hidden /> : i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block text-lg font-bold ${s.done ? 'text-ink-2 line-through' : 'text-ink'}`}>{info.label}</span>
                <span className="block text-ink-2">{info.help}</span>
              </span>
              {!s.done && (
                <span className="flex items-center gap-1 font-semibold text-accent">
                  Ir
                  <ChevronRight size={20} aria-hidden />
                </span>
              )}
            </>
          )
          return (
            <li key={s.key}>
              {s.done ? (
                <div className="flex items-center gap-4 rounded-[14px] px-4 py-3">{body}</div>
              ) : (
                <Link to={info.to} className="flex items-center gap-4 rounded-[14px] border border-line bg-surface px-4 py-3 no-underline hover:bg-sunk">
                  {body}
                </Link>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}

const shortDay = (iso: string) => new Intl.DateTimeFormat('es', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(iso)).replace(/\./g, '')

/** Próximas clases reales del gimnasio (las de la sección Clases). */
function Upcoming({ classes }: { classes: api.GymClassRow[] | null }) {
  const { can } = useSession()
  const list = (classes ?? []).filter((c) => c.status !== 'cancelled').slice(0, 5)
  return (
    <section aria-label="Próximas clases">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl">Próximas clases</h2>
          <p className="m-0 mt-0.5 text-ink-2">{classes === null ? ' ' : list.length === 0 ? 'Ninguna programada' : `${list.length} ${list.length === 1 ? 'clase' : 'clases'} por venir`}</p>
        </div>
        <Link to="/clases" className="btn no-underline">
          Ver todas
        </Link>
      </div>
      {classes === null ? null : list.length === 0 ? (
        <div className="panel flex items-center gap-4 p-6">
          <CalendarDays size={30} className="shrink-0 text-ink-3" aria-hidden />
          <p className="text-lg text-ink-2">No hay clases programadas.{can('members:write') && ' Cree la primera en Clases.'}</p>
        </div>
      ) : (
        <ul className="panel m-0 list-none overflow-hidden p-0">
          {list.map((c) => {
            const isToday = new Date(c.startsAt).toDateString() === new Date().toDateString()
            return (
              <li key={c.id}>
                <Link to={`/clases/${c.id}`} className="flex items-center gap-4 border-t border-line px-6 py-4 no-underline first:border-t-0 hover:bg-sunk">
                  <span className="w-36 shrink-0 tabular-nums max-sm:w-28">
                    <span className="block text-lg font-bold text-ink">{timeText(c.startsAt)}</span>
                    <span className="block text-sm text-ink-2 first-letter:uppercase">{isToday ? 'Hoy' : shortDay(c.startsAt)}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-lg font-bold text-ink">{c.title}</span>
                    <span className="block truncate text-ink-2">{c.instructor ?? 'Sin instructor'}</span>
                  </span>
                  <span className="text-lg font-semibold tabular-nums text-ink">
                    {c.going}
                    {c.capacity ? `/${c.capacity}` : ''}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

/** Clientes con la mensualidad vencida o por vencer, para cobrar: lo más atrasado primero. */
function Pending({ data, gymName }: { data: api.Collections | null; gymName: string }) {
  const list = (data?.items ?? []).slice(0, 6)
  return (
    <section aria-label="Pendientes por pagar">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl">Pendientes por pagar</h2>
          {data && data.items.length > 0 && (
            <p className="m-0 mt-0.5 text-ink-2">
              {data.items.length} {data.items.length === 1 ? 'cliente' : 'clientes'} · {colones(data.total)} por cobrar
            </p>
          )}
        </div>
        {data && data.items.length > 6 && (
          <Link to="/miembros?filtro=overdue" className="btn no-underline">
            Ver todos
          </Link>
        )}
      </div>
      {data === null ? null : list.length === 0 ? (
        <div className="panel flex items-center gap-4 p-6">
          <Check size={28} className="shrink-0 text-ok" aria-hidden />
          <p className="text-lg text-ink-2">Todos los clientes están al día.</p>
        </div>
      ) : (
        <ul className="panel m-0 list-none overflow-hidden p-0">
          {list.map((c) => (
            <li key={c.id}>
              <Link to={`/miembros/${c.id}`} className="pend-row no-underline">
                <span className="min-w-0">
                  <span className="block truncate text-base font-bold text-ink">{c.fullName}</span>
                  <span className="block truncate text-sm text-ink-2">{c.planName ?? 'Sin plan'}</span>
                  {c.phone && (
                    <span className="mt-1.5 inline-block">
                      <WaButton url={waUrl(c.phone, payReminder(gymName, c.fullName, c.status) ?? undefined)} label={`Avisar a ${c.fullName} por WhatsApp`} />
                    </span>
                  )}
                </span>
                <span className={`pend-badge ${c.status === 'overdue' ? 'is-late' : 'is-soon'}`}>{dueText(c.dueDate)}</span>
                <span className="w-28 text-right font-bold tabular-nums text-ink max-sm:hidden">{c.amount != null ? colones(c.amount) : '—'}</span>
                <ChevronRight size={18} className="text-ink-3" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
