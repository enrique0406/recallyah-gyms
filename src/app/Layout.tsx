import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  BadgeDollarSign,
  CalendarDays,
  Dumbbell,
  Home,
  LogOut,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Repeat,
  Store,
  Sun,
  Users,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useSession } from '../data/session'
import type { Permission } from '../lib/api'
import { ROLE_LABEL } from '../lib/format'
import { greeting } from '../components/BoardHeader'
import WelcomeModal from '../components/WelcomeModal'
import TutorialCoach from '../components/TutorialCoach'
import SedeBar from '../components/SedeBar'
import { SedeProvider } from '../data/sede'
import * as api from '../lib/api'

// Responsive con UN solo corte (lg = 1024 px):
//   · computadora: barra lateral fija con las 5 secciones, que se colapsa a
//     solo íconos (se recuerda en este navegador);
//   · tablet y celular: barra arriba (gym + tema + salir) y las 5 secciones
//     en una barra fija abajo.
// El panel hace dos cosas: mensualidades (Clientes) y rutinas; más las clases.
interface Item {
  to: string
  label: string
  icon: LucideIcon
  perm?: Permission
}
const NAV: Item[] = [
  { to: '/', label: 'Inicio', icon: Home },
  { to: '/miembros', label: 'Clientes', icon: Users },
  { to: '/rutinas', label: 'Rutinas', icon: Dumbbell, perm: 'routines' },
  { to: '/clases', label: 'Clases', icon: CalendarDays },
  { to: '/planes', label: 'Planes', icon: BadgeDollarSign },
  { to: '/mi-gimnasio', label: 'Mis gimnasios', icon: Store, perm: 'settings' },
]

/** Secciones que se pueden mirar por sede. */
const FILTERABLE = ['/', '/miembros', '/miembros/importar', '/planes', '/rutinas', '/clases']

export default function Layout() {
  return (
    <SedeProvider>
      <Shell />
    </SedeProvider>
  )
}

function Shell() {
  const { gym, gyms, name, email, logout, chooseGym, can } = useSession()
  // Primer ingreso del propietario: sin teléfono de contacto no sigue (ventana de bienvenida).
  const [profile, setProfile] = useState<api.GymSettings | null>(null)
  const [welcomed, setWelcomed] = useState(0)
  useEffect(() => {
    if (gym?.role === 'OWNER') api.settings().then(setProfile, () => undefined)
  }, [gym?.id, gym?.role])
  // Color de marca del gimnasio: tiñe el acento del panel (botones, enlaces activos…).
  useEffect(() => {
    const root = document.documentElement
    if (!gym?.color) {
      root.style.removeProperty('--accent')
      root.style.removeProperty('--accent-hover')
      root.style.removeProperty('--accent-soft')
      return
    }
    root.style.setProperty('--accent', gym.color)
    root.style.setProperty('--accent-hover', `color-mix(in srgb, ${gym.color} 82%, black)`)
    root.style.setProperty('--accent-soft', `color-mix(in srgb, ${gym.color} 12%, var(--surface))`)
  }, [gym?.color])

  const { pathname } = useLocation()
  // El constructor de rutinas necesita las 3 columnas: usa todo el ancho.
  const wide = pathname.startsWith('/rutinas/')
  const items = NAV.filter((n) => !n.perm || can(n.perm))

  const [collapsed, setCollapsed] = useState(() => read(COLLAPSED_KEY) === '1')
  const toggle = () => {
    setCollapsed((c) => {
      write(COLLAPSED_KEY, c ? '0' : '1')
      return !c
    })
  }
  const [theme, toggleTheme] = useTheme()

  // Marca: "Recallyah Board" en grande y, debajo, el gimnasio y el rol.
  const brand = (
    <div className="flex min-w-0 items-center gap-3">
      <img src="/logo.png" alt="" className="h-10 w-10 shrink-0 rounded-[12px] shadow-[var(--shadow)]" />
      <div className="min-w-0">
        <div className="brand-word">
          Recallyah <span>Board</span>
        </div>
        <div className="truncate text-[0.78rem] text-ink-2">
          {gym?.name}
          {gym && <span className="text-ink-3"> · {gym.role === 'OWNER' && name ? `${greeting()}, ${name.split(' ')[0]}` : ROLE_LABEL[gym.role]}</span>}
        </div>
      </div>
    </div>
  )
  const ThemeIcon = theme === 'dark' ? Sun : Moon
  const themeLabel = theme === 'dark' ? 'Modo claro' : 'Modo oscuro'

  return (
    <div className="flex min-h-screen">
      {/* Computadora */}
      <aside
        className={`sticky top-0 flex h-screen shrink-0 flex-col border-r border-line bg-surface py-4 transition-[width] duration-200 max-lg:hidden ${
          collapsed ? 'w-[var(--sidebar-w-collapsed)] px-2.5' : 'w-[var(--sidebar-w)] px-3'
        }`}
        aria-label="Secciones"
      >
        <div className={`side-head ${collapsed ? 'is-collapsed' : ''}`}>
          <img src="/logo.png" alt={gym?.name ?? ''} className="side-logo" />
          {!collapsed && (
            <div className="min-w-0">
              <div className="brand-word">
                Recallyah <span>Board</span>
              </div>
              <div className="side-gym">{gym?.name}</div>
            </div>
          )}
        </div>

        <nav className={`flex min-h-0 flex-1 flex-col ${collapsed ? 'items-center gap-1.5' : 'gap-1 overflow-y-auto'}`}>
          {items.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              data-tip={collapsed ? label : undefined}
              aria-label={collapsed ? label : undefined}
              className={({ isActive }) => `nav-link ${collapsed ? 'nav-link-icon' : ''} ${isActive ? 'active' : ''}`}
            >
              <Icon size={collapsed ? 19 : 17} strokeWidth={1.9} aria-hidden />
              {!collapsed && label}
            </NavLink>
          ))}
        </nav>

        <div className={`flex flex-col gap-1 border-t border-line pt-3 text-sm text-ink-2 ${collapsed ? 'items-center' : ''}`}>
          <NavLink
            to="/perfil"
            className={({ isActive }) => `side-user ${collapsed ? 'is-collapsed' : ''} ${isActive ? 'active' : ''}`}
            data-tip={collapsed ? 'Perfil' : undefined}
            aria-label={collapsed ? 'Perfil' : undefined}
          >
            <span className="side-avatar" aria-hidden>
              {(name || email || '?').trim().charAt(0).toUpperCase()}
            </span>
            {!collapsed && (
              <span className="min-w-0">
                <strong className="block truncate">{name || email}</strong>
                {name && <small className="block truncate">{email}</small>}
              </span>
            )}
          </NavLink>
          <SideButton collapsed={collapsed} label={collapsed ? 'Desplegar menú' : 'Colapsar menú'} icon={collapsed ? PanelLeftOpen : PanelLeftClose} onClick={toggle} />
          <ThemeSwitch collapsed={collapsed} dark={theme === 'dark'} onToggle={toggleTheme} />
          {gyms && gyms.length > 1 && <SideButton collapsed={collapsed} label="Cambiar gimnasio" icon={Repeat} onClick={() => chooseGym(null)} />}
          <SideButton collapsed={collapsed} label="Salir" icon={LogOut} onClick={logout} tone="danger" />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Tablet y celular: barra de arriba */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-surface/85 px-4 py-2.5 backdrop-blur-xl lg:hidden">
          {brand}
          <div className="flex shrink-0 gap-1.5">
            <NavLink to="/perfil" className="btn btn-sm btn-icon btn-ghost" aria-label="Perfil" title="Perfil">
              <span className="side-avatar" aria-hidden>
                {(name || email || '?').trim().charAt(0).toUpperCase()}
              </span>
            </NavLink>
            <button className="btn btn-sm btn-icon btn-ghost" onClick={toggleTheme} aria-label={themeLabel} title={themeLabel}>
              <ThemeIcon size={17} aria-hidden />
            </button>
            {gyms && gyms.length > 1 && (
              <button className="btn btn-sm" onClick={() => chooseGym(null)}>
                Cambiar
              </button>
            )}
            <button className="btn btn-sm btn-exit" onClick={logout}>
              <LogOut size={15} aria-hidden />
              Salir
            </button>
          </div>
        </header>

        <main className="min-w-0 flex-1 px-10 py-9 max-xl:px-7 max-lg:px-4 max-lg:pb-28 max-lg:pt-5">
          <div className={`mx-auto ${wide ? 'max-w-[1560px]' : 'max-w-content'}`}>
            {FILTERABLE.includes(pathname) && <SedeBar />}
            <div key={pathname} className="page-in">
              <Outlet key={welcomed} />
            </div>
          </div>
        </main>
        {(!profile || profile.ownerPhone) && <TutorialCoach key={welcomed} />}
        {profile && !profile.ownerPhone && (
          <WelcomeModal
            gym={profile}
            onDone={(g) => {
              setProfile(g)
              setWelcomed((n) => n + 1)
            }}
          />
        )}
      </div>

      {/* Tablet y celular: secciones abajo, al alcance del pulgar */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 grid border-t border-line bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
        aria-label="Secciones"
      >
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => tabCls(isActive)}>
            <Icon size={21} strokeWidth={1.9} aria-hidden />
            <span className="max-w-full truncate px-1">{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}

function tabCls(active: boolean) {
  return `flex min-h-[58px] cursor-pointer flex-col items-center justify-center gap-0.5 text-[0.7rem] font-medium no-underline transition-colors ${
    active ? 'text-accent' : 'text-ink-3'
  }`
}

function ThemeSwitch({ collapsed, dark, onToggle }: { collapsed: boolean; dark: boolean; onToggle: () => void }) {
  if (collapsed)
    return (
      <button className="nav-link nav-link-icon w-full cursor-pointer border-0 bg-transparent font-[inherit]" onClick={onToggle} data-tip={dark ? 'Modo claro' : 'Modo oscuro'} aria-label={dark ? 'Modo claro' : 'Modo oscuro'}>
        {dark ? <Sun size={19} strokeWidth={1.9} aria-hidden /> : <Moon size={19} strokeWidth={1.9} aria-hidden />}
      </button>
    )
  return (
    <button role="switch" aria-checked={dark} className="nav-link w-full cursor-pointer justify-between border-0 bg-transparent font-[inherit]" onClick={onToggle} aria-label="Modo oscuro">
      <span className="flex items-center gap-[0.8rem]">
        <Moon size={19} strokeWidth={1.9} aria-hidden />
        Modo oscuro
      </span>
      <span className="switch" aria-hidden />
    </button>
  )
}

function SideButton({ collapsed, label, icon: Icon, onClick, tone }: { collapsed: boolean; label: string; icon: LucideIcon; onClick: () => void; tone?: 'danger' }) {
  return (
    <button
      className={`nav-link w-full cursor-pointer border-0 bg-transparent font-[inherit] ${collapsed ? 'nav-link-icon' : ''} ${tone === 'danger' ? 'nav-link-exit' : ''}`}
      onClick={onClick}
      data-tip={collapsed ? label : undefined}
      aria-label={label}
    >
      <Icon size={collapsed ? 19 : 17} strokeWidth={1.9} aria-hidden />
      {!collapsed && label}
    </button>
  )
}

// ── Preferencias del navegador (menú colapsado y modo oscuro) ──────────────────

const COLLAPSED_KEY = 'gym-panel:sidebar-collapsed'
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
  } catch {
    /* sin almacenamiento: la preferencia solo dura esta visita */
  }
}

/** Modo claro por defecto; el cambio se recuerda y se aplica al <html>. */
function useTheme(): ['light' | 'dark', () => void] {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => (read(THEME_KEY) === 'dark' ? 'dark' : 'light'))
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#18191c' : '#faf0dd')
  }, [theme])
  const toggle = () =>
    setTheme((t) => {
      const next = t === 'dark' ? 'light' : 'dark'
      write(THEME_KEY, next)
      return next
    })
  return [theme, toggle]
}
