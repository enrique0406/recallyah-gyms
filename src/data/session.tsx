// ─────────────────────────────────────────────────────────────────────────────
// SESIÓN DEL PANEL
// El token vive en sessionStorage (no localStorage): sobrevive a un refresh —el
// encargado no tiene por qué volver a escribir la contraseña si se le recarga la
// página— pero se borra al cerrar el navegador de recepción. A diferencia de
// recalia-admin, este panel no puede regalar Pro ni tocar dinero.
// ─────────────────────────────────────────────────────────────────────────────
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import * as api from '../lib/api'
import type { MyGym, Permission } from '../lib/api'

const KEY = 'recallyah-gym-session'

interface Stored {
  token: string
  email: string
  name: string | null
  gymId: string | null
  /** Contraseña inventada por Recallyah (alta de gym): hay que cambiarla antes de ver el panel. */
  mustChangePassword?: boolean
}

interface SessionState {
  email: string | null
  name: string | null
  isAuthenticated: boolean
  mustChangePassword: boolean
  gyms: MyGym[] | null
  gym: MyGym | null
  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string) => Promise<void>
  createGym: () => Promise<void>
  completePasswordChange: (currentPassword: string, newPassword: string) => Promise<void>
  logout: () => void
  chooseGym: (id: string | null) => void
  can: (p: Permission) => boolean
}

const Ctx = createContext<SessionState | null>(null)

function read(): Stored | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Stored) : null
  } catch {
    return null
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [stored, setStored] = useState<Stored | null>(read)
  const [gyms, setGyms] = useState<MyGym[] | null>(null)

  const persist = useCallback((s: Stored | null) => {
    if (s) sessionStorage.setItem(KEY, JSON.stringify(s))
    else sessionStorage.removeItem(KEY)
    setStored(s)
  }, [])

  const logout = useCallback(() => {
    persist(null)
    setGyms(null)
  }, [persist])

  // El cliente de API se reconfigura antes de que cualquier hijo haga fetch.
  api.configureApi({ token: stored?.token ?? null, gymId: stored?.gymId ?? null, onExpired: logout })

  useEffect(() => {
    if (!stored?.token) return
    let alive = true
    api
      .myGyms()
      .then((list) => {
        if (!alive) return
        setGyms(list)
        // Un solo gym (lo normal): se entra directo, sin preguntar nada.
        const current = list.find((g) => g.id === stored.gymId)
        if (!current) persist({ ...stored, gymId: list.length === 1 ? list[0].id : null })
      })
      .catch(() => alive && setGyms([]))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stored?.token])

  const login = useCallback(
    async (email: string, password: string) => {
      const r = await api.login(email, password)
      persist({ token: r.token, email: r.email, name: r.name, gymId: null, mustChangePassword: r.mustChangePassword })
    },
    [persist],
  )

  /** Pantalla obligatoria de primer login: cambia la clave y queda con sesión en este dispositivo. */
  const completePasswordChange = useCallback(
    async (currentPassword: string, newPassword: string) => {
      const r = await api.changePassword(currentPassword, newPassword)
      if (stored) persist({ ...stored, token: r.token ?? stored.token, mustChangePassword: false })
    },
    [stored, persist],
  )

  /** Gimnasio nuevo y vacío para esta cuenta: entra directo al panel como dueño. */
  const startGym = useCallback(async (token: string, base: Omit<Stored, 'gymId'>) => {
    api.configureApi({ token, gymId: null, onExpired: logout })
    const g = await api.createFirstGym()
    persist({ ...base, token, gymId: g.id })
  }, [persist, logout])

  /** Cuenta nueva: solo correo y contraseña; el gimnasio nace vacío y los datos se piden dentro del panel. */
  const register = useCallback(
    async (email: string, password: string) => {
      const r = await api.register(email, password)
      await startGym(r.token, { token: r.token, email: r.email, name: r.name })
    },
    [startGym],
  )

  const createGym = useCallback(async () => {
    if (stored) await startGym(stored.token, stored)
  }, [stored, startGym])

  const chooseGym = useCallback(
    (id: string | null) => {
      if (stored) persist({ ...stored, gymId: id })
    },
    [stored, persist],
  )

  const gym = gyms?.find((g) => g.id === stored?.gymId) ?? null

  const value = useMemo<SessionState>(
    () => ({
      email: stored?.email ?? null,
      name: stored?.name ?? null,
      isAuthenticated: Boolean(stored?.token),
      mustChangePassword: Boolean(stored?.mustChangePassword),
      gyms,
      gym,
      login,
      register,
      createGym,
      completePasswordChange,
      logout,
      chooseGym,
      can: (p) => Boolean(gym?.permissions.includes(p)),
    }),
    [stored, gyms, gym, login, register, createGym, completePasswordChange, logout, chooseGym],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useSession(): SessionState {
  const c = useContext(Ctx)
  if (!c) throw new Error('useSession debe usarse dentro de <SessionProvider>')
  return c
}
