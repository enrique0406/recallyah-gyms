import type { ReactNode } from 'react'
import { Dumbbell, QrCode, Flame } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

/** Marco de las pantallas sin sesión (entrar, invitación, olvidé mi contraseña). */
export interface Pitch {
  headline: string
  points: Array<{ icon: LucideIcon; text: string }>
}

const DEFAULT_PITCH: Pitch = {
  headline: 'Rutinas simples y efectivas.',
  points: [
    { icon: Dumbbell, text: 'Cree rutinas y asígnelas en menos de un minuto' },
    { icon: QrCode, text: 'Sus personas las ven directo en la app' },
    { icon: Flame, text: 'Rachas que los hacen volver' },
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
