import { Children, Fragment, isValidElement, useCallback, useEffect, useId, useRef, useState } from 'react'
import type { InputHTMLAttributes, KeyboardEvent as ReactKeyEvent, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'
import { Check, ChevronDown, ChevronLeft, Loader2 } from 'lucide-react'
import type { PayStatus } from '../lib/api'
import { STATUS_LABEL } from '../lib/format'

// ── Datos asíncronos ─────────────────────────────────────────────────────────

export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const ref = useRef(fn)
  ref.current = fn

  const reload = useCallback(async () => {
    setLoading(true)
    try {
      setData(await ref.current())
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void reload()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return { data, setData, error, loading, reload }
}

export function Loading({ text = 'Cargando…' }: { text?: string }) {
  return (
    <div className="flex items-center gap-3 py-10 text-ink-2" role="status">
      <Loader2 className="animate-spin" size={15} aria-hidden />
      {text}
    </div>
  )
}

/** Barra gris con brillo, para los esqueletos de carga. */
export function Skeleton({ w, h = 14, className = '' }: { w?: number | string; h?: number; className?: string }) {
  return <span className={`skel ${className}`} style={{ width: w ?? '100%', height: h }} aria-hidden />
}

/** Lista fantasma mientras cargan los clientes (u otras listas en panel). */
export function SkeletonList({ rows = 6 }: { rows?: number }) {
  return (
    <div className="panel overflow-hidden" role="status" aria-label="Cargando…">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="skel-row">
          <span className="skel skel-avatar" aria-hidden />
          <span className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton w="42%" h={15} />
            <Skeleton w="28%" h={12} />
          </span>
          <Skeleton w={70} h={24} className="skel-pill" />
        </div>
      ))}
    </div>
  )
}

/** Tarjetas fantasma (rutinas, etc.). */
export function SkeletonCards({ count = 3 }: { count?: number }) {
  return (
    <div className="flex flex-col gap-4" role="status" aria-label="Cargando…">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="panel flex items-center justify-between gap-4 p-6">
          <span className="flex min-w-0 flex-1 flex-col gap-2.5">
            <Skeleton w="38%" h={18} />
            <Skeleton w="60%" h={13} />
          </span>
          <Skeleton w={110} h={34} className="skel-pill" />
        </div>
      ))}
    </div>
  )
}


/** Arranque del panel: barra superior + título + tarjetas fantasma (mientras se carga la sesión). */
export function SkeletonShell() {
  return (
    <div className="flex min-h-screen flex-col" role="status" aria-label="Cargando…">
      <div className="flex items-center justify-between gap-3 border-b border-line bg-surface px-5 py-3">
        <div className="flex items-center gap-4">
          <Skeleton w={150} h={30} />
          <Skeleton w={92} h={34} className="skel-pill" />
          <Skeleton w={92} h={34} className="skel-pill" />
        </div>
        <Skeleton w={84} h={34} className="skel-pill" />
      </div>
      <div className="mx-auto w-full max-w-[1080px] px-5 py-8">
        <Skeleton w={190} h={30} />
        <div className="mt-2">
          <Skeleton w="46%" h={14} />
        </div>
        <div className="mt-7">
          <SkeletonCards />
        </div>
      </div>
    </div>
  )
}

/** Editor de rutina: título, pasos y la lista de ejercicios con la vista de la app a un lado. */
export function SkeletonEditor() {
  return (
    <div role="status" aria-label="Cargando…">
      <Skeleton w={200} h={30} />
      <div className="mt-2">
        <Skeleton w={150} h={14} />
      </div>
      <div className="mt-5 flex gap-2">
        <Skeleton w={130} h={36} className="skel-pill" />
        <Skeleton w={90} h={36} className="skel-pill" />
        <Skeleton w={110} h={36} className="skel-pill" />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="panel flex flex-col gap-5 p-5">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4">
              <Skeleton w={52} h={52} />
              <span className="flex flex-1 flex-col gap-2.5">
                <Skeleton w="48%" h={16} />
                <Skeleton w="72%" h={36} />
              </span>
            </div>
          ))}
        </div>
        <div className="panel hidden p-5 lg:block">
          <Skeleton w="100%" h={300} />
        </div>
      </div>
    </div>
  )
}

/** Ficha de una persona (o su rutina): cabecera y un par de bloques. */
export function SkeletonDetail() {
  return (
    <div role="status" aria-label="Cargando…" className="flex flex-col gap-5">
      <div className="flex items-center gap-4">
        <span className="skel skel-avatar" aria-hidden style={{ width: 52, height: 52 }} />
        <span className="flex flex-col gap-2.5">
          <Skeleton w={200} h={22} />
          <Skeleton w={140} h={13} />
        </span>
      </div>
      <div className="panel flex flex-col gap-3 p-5">
        <Skeleton w="30%" h={16} />
        <Skeleton w="80%" h={13} />
        <Skeleton w="64%" h={13} />
      </div>
      <SkeletonCards count={2} />
    </div>
  )
}

export function ErrorBox({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <div className="panel flex flex-wrap items-center justify-between gap-4 p-5" role="alert">
      <span className="font-bold text-late">{text}</span>
      {onRetry && (
        <button className="btn" onClick={onRetry}>
          Intentar de nuevo
        </button>
      )}
    </div>
  )
}

// ── Estructura de página ─────────────────────────────────────────────────────

export function PageHeader({ title, subtitle, action, back }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode; back?: ReactNode }) {
  return (
    <header className="mb-6">
      {back && <div className="mb-3">{back}</div>}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1>{title}</h1>
          {subtitle && <p className="mt-1 text-ink-2">{subtitle}</p>}
        </div>
        {action}
      </div>
    </header>
  )
}

export function StatusBadge({ status }: { status: PayStatus }) {
  return <span className={`status status-${status}`}>{STATUS_LABEL[status]}</span>
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="panel flex flex-col items-start gap-3 p-8">
      <h2>{title}</h2>
      {children && <p className="max-w-prose text-ink-2">{children}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

// ── Formularios ──────────────────────────────────────────────────────────────

interface FieldProps {
  label: string
  hint?: string
  error?: string | null
  required?: boolean
}

export function TextField({ label, hint, error, required, ...rest }: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="field">
      <span>
        {label}
        {required && <span className="text-late"> *</span>}
      </span>
      <input className="input" aria-invalid={Boolean(error)} required={required} {...rest} />
      {error ? <small className="!text-late font-bold">{error}</small> : hint && <small>{hint}</small>}
    </label>
  )
}

export function TextArea({ label, hint, ...rest }: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <label className="field">
      <span>{label}</span>
      <textarea className="input" {...rest} />
      {hint && <small>{hint}</small>}
    </label>
  )
}

interface Opt {
  value: string
  label: ReactNode
  disabled: boolean
}

/** Aplana los <option> hijos (también dentro de fragments y arreglos) a una lista simple. */
function readOptions(children: ReactNode): Opt[] {
  const out: Opt[] = []
  Children.forEach(children, (c) => {
    if (!isValidElement(c)) return
    const p = c.props as { value?: string | number; children?: ReactNode; disabled?: boolean }
    if (c.type === Fragment) out.push(...readOptions(p.children))
    else out.push({ value: String(p.value ?? p.children ?? ''), label: p.children, disabled: Boolean(p.disabled) })
  })
  return out
}

/**
 * Desplegable propio (HTML + CSS): reemplaza al <select> nativo para que se vea
 * igual en todos los sistemas. Mantiene la misma API: <option> de hijos y
 * onChange con { target: { value } }.
 */
export function SelectField({
  label,
  hint,
  children,
  value,
  onChange,
  disabled,
  required,
}: FieldProps & Pick<SelectHTMLAttributes<HTMLSelectElement>, 'disabled' | 'required'> & {
  children?: ReactNode
  value?: string | number
  onChange?: (e: { target: { value: string } }) => void
}) {
  const options = readOptions(children)
  const current = String(value ?? '')
  const selected = options.find((o) => o.value === current)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [pos, setPos] = useState<{ left: number; width: number; top?: number; bottom?: number; maxH: number }>({ left: 0, width: 0, maxH: 280 })
  const btn = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const uid = useId()

  const openMenu = () => {
    const r = btn.current?.getBoundingClientRect()
    if (!r) return
    const below = window.innerHeight - r.bottom - 12
    const above = r.top - 12
    const up = below < 200 && above > below
    setPos(
      up
        ? { left: r.left, width: r.width, bottom: window.innerHeight - r.top + 6, maxH: Math.min(300, above) }
        : { left: r.left, width: r.width, top: r.bottom + 6, maxH: Math.min(300, below) },
    )
    setActive(Math.max(0, options.findIndex((o) => o.value === current)))
    setOpen(true)
  }

  const pick = (o: Opt) => {
    if (o.disabled) return
    onChange?.({ target: { value: o.value } })
    setOpen(false)
    btn.current?.focus()
  }

  useEffect(() => {
    if (!open) return
    const close = (e: Event) => {
      if (e.type === 'scroll' && list.current?.contains(e.target as Node)) return
      setOpen(false)
    }
    const down = (e: MouseEvent) => {
      const t = e.target as Node
      if (!list.current?.contains(t) && !btn.current?.contains(t)) setOpen(false)
    }
    document.addEventListener('mousedown', down)
    window.addEventListener('resize', close)
    window.addEventListener('scroll', close, true)
    return () => {
      document.removeEventListener('mousedown', down)
      window.removeEventListener('resize', close)
      window.removeEventListener('scroll', close, true)
    }
  }, [open])

  useEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  const onKey = (e: ReactKeyEvent<HTMLButtonElement>) => {
    if (e.key === 'Escape' && open) {
      e.stopPropagation()
      setOpen(false)
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!open) return openMenu()
      const step = e.key === 'ArrowDown' ? 1 : -1
      let i = active
      for (let n = 0; n < options.length; n++) {
        i = (i + step + options.length) % options.length
        if (!options[i].disabled) break
      }
      setActive(i)
    } else if ((e.key === 'Enter' || e.key === ' ') && open) {
      e.preventDefault()
      pick(options[active])
    } else if (e.key === 'Tab') setOpen(false)
  }

  return (
    <div className="field">
      <span id={`${uid}-l`}>
        {label}
        {required && <span className="text-late"> *</span>}
      </span>
      <button
        ref={btn}
        type="button"
        className="input dd-btn"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={`${uid}-l`}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={onKey}
      >
        <span className="dd-value">{selected?.label ?? '—'}</span>
        <ChevronDown size={18} className="dd-chev" aria-hidden />
      </button>
      {open && (
        <ul
          ref={list}
          role="listbox"
          aria-labelledby={`${uid}-l`}
          className="dd-menu"
          style={{ left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom, maxHeight: pos.maxH }}
        >
          {options.map((o, i) => (
            <li
              key={o.value}
              role="option"
              aria-selected={o.value === current}
              aria-disabled={o.disabled}
              className={`dd-opt ${i === active ? 'is-active' : ''}`}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(o)}
            >
              <span>{o.label}</span>
              {o.value === current && <Check size={18} aria-hidden />}
            </li>
          ))}
        </ul>
      )}
      {hint && <small>{hint}</small>}
    </div>
  )
}

// ── Modal y confirmación ─────────────────────────────────────────────────────

export function Modal({ title, onClose, children, wide, large }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean; large?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`dialog ${wide ? 'dialog-wide' : ''} ${large ? 'dialog-large' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <h2 className="mb-5">{title}</h2>
        {children}
      </div>
    </div>
  )
}

/**
 * Formulario a página completa (en la sección, no flotando): reemplaza a <Modal>
 * en los asistentes largos para que nada se recorte ni se superponga.
 */
export function FormPage({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="page-in">
      <PageHeader
        back={
          <button type="button" className="inline-flex items-center gap-1 bg-transparent p-0 text-ink-2" onClick={onClose}>
            <ChevronLeft size={16} aria-hidden />
            Volver
          </button>
        }
        title={title}
      />
      {/* dialog-large: reutiliza los estilos de los asistentes (pasos, campos, botones) */}
      <div className="dialog-large formpage" role="region" aria-label={title}>
        {children}
      </div>
    </div>
  )
}

/**
 * Confirmación de una acción importante. El botón dice exactamente lo que va a
 * pasar ("Marcar como pagado"), nunca "Aceptar".
 */
export function Confirm({
  title,
  children,
  confirmLabel,
  danger,
  onConfirm,
  onClose,
}: {
  title: string
  children?: ReactNode
  confirmLabel: string
  danger?: boolean
  onConfirm: () => Promise<unknown> | void
  onClose: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = async () => {
    setBusy(true)
    setError(null)
    try {
      await onConfirm()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo completar.')
      setBusy(false)
    }
  }
  return (
    <Modal title={title} onClose={onClose}>
      {children && <div className="mb-6 text-ink-2">{children}</div>}
      {error && <p className="mb-4 font-bold text-late">{error}</p>}
      <div className="flex flex-wrap justify-end gap-3">
        <button className="btn" onClick={onClose} disabled={busy}>
          Cancelar
        </button>
        <button className={`btn ${danger ? 'btn-danger-solid' : 'btn-primary'}`} onClick={run} disabled={busy} autoFocus>
          {busy ? 'Un momento…' : confirmLabel}
        </button>
      </div>
    </Modal>
  )
}
