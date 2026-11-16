import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { Dumbbell, LogOut, Printer, QrCode as QrIcon, User, Users, X } from 'lucide-react'
import type { FormEvent } from 'react'
import * as api from '../lib/api'
import type { Branch } from '../lib/api'
import { qrUrl } from '../lib/qr'
import { useSession } from '../data/session'
import { useToast } from '../components/toast'
import { QrCode, QrPoster } from '../components/QrCode'
import WelcomeModal from '../components/WelcomeModal'
import GymColorEditor from '../components/GymColorEditor'

export default function Layout() {
  return <Shell />
}

function Shell() {
  const { name, email, logout, gym } = useSession()
  const { pathname, search } = useLocation()
  const wide = pathname.startsWith('/rutinas/')
  const fromClient = search.includes('miembro=')
  const [theme, toggleTheme] = useTheme()
  const mobile = useIsMobile()
  const [profileOpen, setProfileOpen] = useState(false)
  const [qrOpen, setQrOpen] = useState(false)
  const [printing, setPrinting] = useState<Branch | null>(null)
  const isDark = theme === 'dark'
  // Primer ingreso del dueño: hasta que deje su nombre, su teléfono y el nombre del gimnasio no sigue.
  const [profile, setProfile] = useState<api.GymSettings | null>(null)
  const [welcomed, setWelcomed] = useState(0)
  useEffect(() => {
    if (gym?.role === 'OWNER') api.settings().then(setProfile, () => undefined)
  }, [gym?.id, gym?.role])
  const needsWelcome = !!profile && (!profile.ownerPhone || !profile.ownerName || /^mi gimnasio$/i.test(profile.name.trim()))

  useEffect(() => {
    if (!printing) return
    void api.qrPrinted(printing.id).catch(() => undefined)
    const t = setTimeout(() => {
      window.print()
      setPrinting(null)
    }, 250)
    return () => clearTimeout(t)
  }, [printing])

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-surface px-5 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <img src="/logo.png" alt="" className="h-9 w-9 shrink-0 rounded-[10px] shadow-[var(--shadow)]" />
          <span className="brand-word max-sm:hidden">Recallyah <span>Board</span></span>
          <nav className="top-tabs" aria-label="Secciones">
            <NavLink to="/clientes" className={({ isActive }) => `top-tab${isActive || fromClient ? ' active' : ''}`}><Users size={17} aria-hidden />Clientes</NavLink>
            <NavLink to="/rutinas" className={({ isActive }) => `top-tab${isActive && !fromClient ? ' active' : ''}`}><Dumbbell size={17} aria-hidden />Rutinas</NavLink>
          </nav>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <div className="relative top-action">
            <button
              data-popover-toggle
              className="btn btn-sm btn-icon btn-ghost"
              onClick={() => {
                setQrOpen((o) => !o)
                setProfileOpen(false)
              }}
              aria-label="Código QR del gimnasio"
              title="Código QR del gimnasio"
            >
              <QrIcon size={18} aria-hidden />
            </button>
            {qrOpen && !mobile && <QrPopover onClose={() => setQrOpen(false)} onPrint={(b) => { setQrOpen(false); setPrinting(b) }} />}
          </div>
          <div className="relative top-action">
            <button
              data-popover-toggle
              className="btn btn-sm btn-icon btn-ghost"
              onClick={() => {
                setProfileOpen((o) => !o)
                setQrOpen(false)
              }}
              aria-label="Perfil"
              title="Perfil"
            >
              <User size={17} aria-hidden />
            </button>
            {profileOpen && !mobile && <ProfilePopover name={name} email={email} onClose={() => setProfileOpen(false)} />}
          </div>
          <label className="theme-switch">
            <input type="checkbox" className="theme-switch__checkbox" checked={isDark} onChange={toggleTheme} />
            <div className="theme-switch__container">
              <div className="theme-switch__circle-container">
                <div className="theme-switch__sun-moon-container">
                  <div className="theme-switch__moon">
                    <div className="theme-switch__spot" />
                    <div className="theme-switch__spot" />
                    <div className="theme-switch__spot" />
                  </div>
                </div>
              </div>
              <div className="theme-switch__clouds" />
              <div className="theme-switch__stars-container">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 55" fill="none">
                  <path fillRule="evenodd" clipRule="evenodd" d="M135.831 3.00688C135.055 3.85027 134.111 4.29946 133 4.35447C134.111 4.40947 135.055 4.85867 135.831 5.71123C136.607 6.56379 136.996 7.56959 136.996 8.72562C136.996 7.56959 137.385 6.56379 138.161 5.71123C138.937 4.85867 139.881 4.40947 140.992 4.35447C139.881 4.29946 138.937 3.85027 138.161 3.00688C137.385 2.16348 136.996 1.15768 136.996 0.00165368C136.996 1.15768 136.607 2.16348 135.831 3.00688ZM## 117.055 10.6498C115.726 11.2753 114.514 12.2086 113.42 13.4498C114.514 14.691 115.726 15.6243 117.055 16.2498C118.384 16.8753 119.701 17.1581 121.007 17.0981C119.701 17.0381 118.384 17.3209 117.055 17.9464C115.726 18.572 114.514 19.5053 113.42 20.7464C114.514 21.9876 115.726 22.921 117.055 23.5765C118.384 24.1721 119.701 24.4549 121.007 24.3949C119.701 24.335 118.384 24.0222 117.055 23.3967C115.726 22.7712 114.514 21.8378 113.42 20.5765C112.326 21.8378 111.114 22.7712 109.785 23.3967C108.456 24.0222 107.139 24.335 105.833 24.3949C107.139 24.4549 108.456 24.1721 109.785 23.5765C111.114 22.921 112.326 21.9876 113.42 20.7464C112.326 19.5053 111.114 18.572 109.785 17.9464C108.456 17.3209 107.139 17.0381 105.833 17.0981C107.139 17.1581 108.456 16.8753 109.785 16.2498C111.114 15.6243 112.326 14.691 113.42 13.4498C112.326 12.2086 111.114 11.2753 109.785 10.6498C108.456 10.0243 107.139 9.74153 105.833 9.80153C107.139 9.86153 108.456 10.1443 109.785 10.7698C111.114 11.3953 112.326 12.3286 113.42 13.5765C114.514 12.3286 115.726 11.3953 117.055 10.7698C118.384 10.1443 119.701 9.86153 121.007 9.80153C119.701 9.74153 118.384 10.0243 117.055 10.6498ZM132 44.3545C131.379 43.8394 130.598 43.5765 129.66 43.5765C130.598 43.5765 131.379 43.3137 132 42.7985C132.621 42.2834 132.992 41.5834 133.105 40.6985C132.992 41.5834 132.621 42.2834 132 42.7985C131.379 43.3137 130.598 43.5765 129.66 43.5765C130.598 43.5765 131.379 43.8394 132 44.3545C132.621 44.8697 132.992 45.5697 133.105 46.4545C132.992 45.5697 132.621 44.8697 132 44.3545Z" fill="currentColor" />
                </svg>
              </div>
            </div>
          </label>
          <button className="btn btn-sm btn-exit" onClick={logout}>
            <LogOut size={15} aria-hidden />
            <span className="exit-label">Salir</span>
          </button>
        </div>
      </header>

      {/* Celular: barra fija abajo con las secciones y los atajos (QR, perfil) */}
      <nav className="tabbar" aria-label="Secciones">
        <NavLink to="/clientes" className={({ isActive }) => `tabbar-item${(isActive || fromClient) && !qrOpen && !profileOpen ? ' active' : ''}`}>
          <Users size={21} aria-hidden />
          <span>Clientes</span>
        </NavLink>
        <NavLink to="/rutinas" className={({ isActive }) => `tabbar-item${isActive && !fromClient && !qrOpen && !profileOpen ? ' active' : ''}`}>
          <Dumbbell size={21} aria-hidden />
          <span>Rutinas</span>
        </NavLink>
        <button
          type="button"
          data-popover-toggle
          className={`tabbar-item${qrOpen ? ' active' : ''}`}
          onClick={() => {
            setQrOpen((o) => !o)
            setProfileOpen(false)
          }}
        >
          <QrIcon size={21} aria-hidden />
          <span>QR</span>
        </button>
        <button
          type="button"
          data-popover-toggle
          className={`tabbar-item${profileOpen ? ' active' : ''}`}
          onClick={() => {
            setProfileOpen((o) => !o)
            setQrOpen(false)
          }}
        >
          <User size={21} aria-hidden />
          <span>Perfil</span>
        </button>
      </nav>
      {qrOpen && mobile && <div className="sheet-wrap"><QrPopover sheet onClose={() => setQrOpen(false)} onPrint={(b) => { setQrOpen(false); setPrinting(b) }} /></div>}
      {profileOpen && mobile && <div className="sheet-wrap"><ProfilePopover sheet name={name} email={email} onClose={() => setProfileOpen(false)} /></div>}

      <main className="min-w-0 flex-1 px-6 py-7 max-lg:px-4 max-lg:py-5 max-md:pb-28">
        <div className={`mx-auto ${wide ? 'max-w-[1560px]' : 'max-w-content'}`}>
          <div key={pathname} className="page-in">
            <Outlet key={welcomed} />
          </div>
        </div>
      </main>
      {profile && needsWelcome && (
        <WelcomeModal
          gym={profile}
          onDone={(g) => {
            setProfile(g)
            setWelcomed((n) => n + 1)
          }}
        />
      )}
      {printing?.qrToken && (
        <QrPoster gymName={profile?.name ?? gym?.name ?? 'Mi gimnasio'} branchName={printing.isMain ? null : printing.name} value={qrUrl(printing.qrToken)} />
      )}
    </div>
  )
}

// ── Códigos QR del gimnasio (uno por sede) ───────────────────────────────────

function QrPopover({ onClose, onPrint, sheet }: { onClose: () => void; onPrint: (b: Branch) => void; sheet?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [list, setList] = useState<Branch[] | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    api.branches().then((b) => setList(b.filter((x) => x.active && x.qrToken))).catch(() => setError(true))
  }, [])

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if ((e.target as Element).closest?.('[data-popover-toggle]')) return
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  return (
    <div ref={ref} className={`${sheet ? 'sheet-pop' : 'pop-desktop'} absolute right-0 top-full z-50 mt-2 w-80 rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-pop)]`}>
      <div className="mb-1 flex items-center justify-between">
        <h3 className="text-base font-bold text-ink">Código QR</h3>
        <button className="btn btn-sm btn-icon btn-ghost" onClick={onClose} aria-label="Cerrar">
          <X size={16} aria-hidden />
        </button>
      </div>
      <p className="mb-4 text-xs text-ink-3">Péguelo en recepción. Quien lo escanee con la app Recallyah queda en su lista de clientes.</p>
      {error && <p className="text-sm text-late">No se pudo cargar el código.</p>}
      {!list && !error && <p className="text-sm text-ink-3">Cargando…</p>}
      {list?.length === 0 && <p className="text-sm text-ink-2">Este gimnasio aún no tiene código QR.</p>}
      <div className="flex flex-col gap-4">
        {list?.map((b) => (
          <div key={b.id} className="flex items-center gap-4">
            <QrCode value={qrUrl(b.qrToken!)} size={92} label={`Código QR de ${b.name}`} />
            <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
              <b className="truncate text-sm text-ink">{b.name}</b>
              <button className="btn btn-sm btn-primary" onClick={() => onPrint(b)}>
                <Printer size={14} aria-hidden />
                Imprimir
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Perfil flotante ──────────────────────────────────────────────────────────

function ProfilePopover({ name, email, onClose, sheet }: { name: string | null; email: string | null; onClose: () => void; sheet?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const { can } = useSession()

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if ((e.target as Element).closest?.('[data-popover-toggle]')) return
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  return (
    <div
      ref={ref}
      className={`${sheet ? 'sheet-pop' : 'pop-desktop'} absolute right-0 top-full z-50 mt-2 w-80 rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-pop)] max-h-[calc(100dvh-90px)] overflow-y-auto`}
    >
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-base font-bold text-ink">Perfil</h3>
        <button className="btn btn-sm btn-icon btn-ghost" onClick={onClose} aria-label="Cerrar">
          <X size={16} aria-hidden />
        </button>
      </div>

      <div className="mb-5 flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-sm font-bold text-[var(--accent)]">
          {(name || email || '?').trim().charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          {name && <p className="truncate text-sm font-semibold text-ink">{name}</p>}
          <p className="truncate text-xs text-ink-3">{email}</p>
        </div>
      </div>

      {can('gym:edit') && <GymColorEditor />}

      <PasswordForm onDone={onClose} />
    </div>
  )
}

function PasswordForm({ onDone }: { onDone: () => void }) {
  const { completePasswordChange } = useSession()
  const toast = useToast()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (newPassword !== confirm) {
      toast.error('Las contraseñas no coinciden.')
      return
    }
    setBusy(true)
    try {
      await completePasswordChange(currentPassword, newPassword)
      toast.show('Contraseña actualizada.')
      setCurrentPassword('')
      setNewPassword('')
      setConfirm('')
      onDone()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo cambiar la contraseña.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-3">Cambiar contraseña</h4>
      <input
        className="input"
        type="password"
        placeholder="Contraseña actual"
        autoComplete="current-password"
        value={currentPassword}
        onChange={(e) => setCurrentPassword(e.target.value)}
        required
      />
      <input
        className="input"
        type="password"
        placeholder="Nueva contraseña"
        autoComplete="new-password"
        minLength={8}
        value={newPassword}
        onChange={(e) => setNewPassword(e.target.value)}
        required
      />
      <input
        className="input"
        type="password"
        placeholder="Repetir nueva"
        autoComplete="new-password"
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        required
      />
      <button className="btn btn-primary btn-sm self-end" disabled={busy}>
        {busy ? 'Guardando…' : 'Guardar'}
      </button>
    </form>
  )
}

/* ── Sidebar desactivado ──────────────────────────────────────────────────────
// El sidebar, perfil page, nav items, tabs de mobile, etc. se desactivaron
// para simplificar el panel. Si se necesita reactivar, revisar git history.
────────────────────────────────────────────────────────────────────────────── */

const THEME_KEY = 'gym-panel:theme'

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {}
}

/** ¿La pantalla es de celular? Solo se dibuja el panel (QR / perfil) que corresponde: dos copias a la vez se cerraban entre sí. */
function useIsMobile(): boolean {
  const q = '(max-width: 767px)'
  const [m, setM] = useState(() => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(q).matches : false))
  useEffect(() => {
    const mq = window.matchMedia(q)
    const on = () => setM(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return m
}

function useTheme(): ['light' | 'dark', () => void] {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => (read(THEME_KEY) === 'dark' ? 'dark' : 'light'))
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0f1117' : '#f7f8fa')
  }, [theme])
  const toggle = () =>
    setTheme((t) => {
      const next = t === 'dark' ? 'light' : 'dark'
      write(THEME_KEY, next)
      return next
    })
  return [theme, toggle]
}
