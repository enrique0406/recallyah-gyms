// Aviso abajo al centro, con botón "Deshacer" opcional. Es la red de seguridad
// del panel: toda acción importante se puede revertir desde acá mientras el aviso
// está visible.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AlertTriangle, Check } from 'lucide-react'

interface Toast {
  id: number
  text: string
  tone: 'info' | 'error'
  undo?: () => Promise<unknown> | void
  ms: number
}

interface ToastApi {
  show: (text: string, opts?: { undo?: Toast['undo']; ms?: number }) => void
  error: (text: string) => void
}

const Ctx = createContext<ToastApi | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null)
  const [busy, setBusy] = useState(false)
  const seq = useRef(0)

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast((cur) => (cur?.id === toast.id ? null : cur)), toast.ms)
    return () => clearTimeout(t)
  }, [toast])

  const show = useCallback<ToastApi['show']>((text, opts) => {
    // Con "Deshacer" el aviso dura más: hay que darle tiempo a una persona mayor
    // a leerlo y decidir.
    setToast({ id: ++seq.current, text, tone: 'info', undo: opts?.undo, ms: opts?.ms ?? (opts?.undo ? 10_000 : 4_000) })
  }, [])

  const error = useCallback((text: string) => {
    setToast({ id: ++seq.current, text, tone: 'error', ms: 7_000 })
  }, [])

  const runUndo = async () => {
    if (!toast?.undo) return
    setBusy(true)
    try {
      await toast.undo()
      setToast({ id: ++seq.current, text: 'Listo, se deshizo.', tone: 'info', ms: 3_000 })
    } catch (e) {
      setToast({ id: ++seq.current, text: e instanceof Error ? e.message : 'No se pudo deshacer.', tone: 'error', ms: 7_000 })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Ctx.Provider value={{ show, error }}>
      {children}
      {toast && (
        <div role="status" aria-live="polite" className={`toast ${toast.tone === 'error' ? 'toast-error' : ''}`}>
          <span className="toast-icon" aria-hidden>
            {toast.tone === 'error' ? <AlertTriangle size={18} /> : <Check size={18} />}
          </span>
          <span>{toast.text}</span>
          {toast.undo ? (
            <button className="btn" onClick={runUndo} disabled={busy}>
              Deshacer
            </button>
          ) : (
            <button className="btn btn-sm !px-3" onClick={() => setToast(null)} aria-label="Cerrar aviso">
              ✕
            </button>
          )}
        </div>
      )}
    </Ctx.Provider>
  )
}

export function useToast(): ToastApi {
  const c = useContext(Ctx)
  if (!c) throw new Error('useToast fuera de <ToastProvider>')
  return c
}
