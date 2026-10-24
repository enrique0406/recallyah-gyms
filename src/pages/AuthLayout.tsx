import type { ReactNode } from 'react'
import { CalendarDays, Dumbbell, Wallet } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

/** Marco de las pantallas sin sesión (entrar, invitación, olvidé mi contraseña). */
export interface Pitch {
  headline: string
  points: Array<{ icon: LucideIcon; text: string }>
}

const DEFAULT_PITCH: Pitch = {
  headline: 'Su gimnasio, en orden y en un solo lugar.',
  points: [
    { icon: Wallet, text: 'Mensualidades y vencimientos al día' },
    { icon: Dumbbell, text: 'Rutinas que llegan a la app de cada cliente' },
    { icon: CalendarDays, text: 'Clases, medidas y avance' },
  ],
}

export default function AuthLayout({ children, pitch = DEFAULT_PITCH }: { children: ReactNode; pitch?: Pitch }) {
  return (
    <main className="login">
      <aside className="login-hero">
        <div className="login-brand">
          <img src="/logo.png" alt="" />
          <span>
            Recallyah <b>Board</b>
          </span>
        </div>
        <div className="login-pitch">
          <h2>{pitch.headline}</h2>
          <ul>
            {pitch.points.map(({ icon: Icon, text }) => (
              <li key={text}>
                <Icon size={18} aria-hidden /> {text}
              </li>
            ))}
          </ul>
        </div>
        <small>© {new Date().getFullYear()} Recallyah</small>
      </aside>

      <section className="login-panel">
        <div className="login-form">
          <img src="/logo.png" alt="Recallyah" className="login-mobile-logo" />
          {children}
        </div>
      </section>
    </main>
  )
}
