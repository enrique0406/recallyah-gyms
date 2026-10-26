import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import * as api from '../lib/api'
import type { Branch } from '../lib/api'
import { useSession } from './session'

// La sede que el dueño está mirando: "todas" (null) o una. Vale para todas las secciones
// que se pueden filtrar por sede, y se recuerda por gimnasio en este navegador.

interface SedeState {
  branches: Branch[]
  /** null = todas las sedes. */
  sedeId: string | null
  setSedeId: (id: string | null) => void
  /** Hay más de una sede activa: solo entonces tiene sentido filtrar. */
  multi: boolean
  /** Volver a pedir las sedes al backend (tras crear, editar o desactivar una). */
  refresh: () => void
}

const Ctx = createContext<SedeState | null>(null)

export function SedeProvider({ children }: { children: ReactNode }) {
  const { gym } = useSession()
  const key = `gym-panel:sede:${gym?.id}`
  const [branches, setBranches] = useState<Branch[]>([])
  const [sedeId, setId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  })

  const load = useCallback(() => {
    api.branches().then((b) => setBranches(b.filter((x) => x.active)), () => undefined)
  }, [])

  // Al cambiar de gimnasio: olvida las sedes del anterior y recuerda la sede que
  // se estaba viendo en ESTE gimnasio (cada gym guarda la suya). Evita que el
  // filtro de un gimnasio arrastre datos a otro.
  useEffect(() => {
    setBranches([])
    try {
      setId(localStorage.getItem(key))
    } catch {
      setId(null)
    }
    load()
  }, [gym?.id, key, load])

  const multi = branches.length > 1
  // Si la sede guardada ya no existe (o solo queda una), se muestran todas.
  const valid = sedeId && branches.some((b) => b.id === sedeId) ? sedeId : null

  const value = useMemo<SedeState>(
    () => ({
      branches,
      multi,
      sedeId: valid,
      refresh: load,
      setSedeId: (id) => {
        setId(id)
        try {
          if (id) localStorage.setItem(key, id)
          else localStorage.removeItem(key)
        } catch {
          /* sin almacenamiento: solo dura esta visita */
        }
      },
    }),
    [branches, multi, valid, key, load],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useSede(): SedeState {
  const c = useContext(Ctx)
  if (!c) throw new Error('useSede debe usarse dentro de <SedeProvider>')
  return c
}
