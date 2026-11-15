import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ChevronDown, GraduationCap } from 'lucide-react'
import * as api from '../lib/api'
import { useSession } from '../data/session'
import { useSede } from '../data/sede'

type Key = Exclude<api.Onboarding['steps'][number]['key'], 'login'>

/** Cada paso explica qué hacer y por qué importa, en el orden en que un gimnasio necesita arrancar.
 *  Modelo “solo rutinas”: sin planes ni clientes. */
const LESSONS: Record<Key, { title: string; why: string; how: string[]; to: string; go: string }> = {
  info: {
    title: 'Complete los datos de su gimnasio',
    why: 'Es lo que ven las personas en la app: el nombre, dónde queda y cuándo abre.',
    how: ['En Mi gimnasio, presione “Completar” en su gimnasio.', 'Presione “Completar datos” y responda los tres pasos: nombre y dirección, contacto, horario.', 'Al terminar verá aquí toda la información guardada.'],
    to: '/mi-gimnasio',
    go: 'Ir a Mi gimnasio',
  },
  // Ocultos en modelo “solo rutinas” — el backend todavía los envía, pero se saltan.
  plans: {
    title: '', why: '', how: [], to: '/rutinas', go: '',
  },
  members: {
    title: '', why: '', how: [], to: '/rutinas', go: '',
  },
  routine: {
    title: 'Arme una rutina',
    why: 'Cuando alguien escanea el código QR, usted le asigna su rutina y la ve en la app.',
    how: ['Presione “Nueva rutina”.', 'Cree una carpeta por día de entrenamiento (ej.: Brazo), marque sus días y agregue los ejercicios.', 'Después podrá asignarla a cada persona que escanee el código QR.'],
    to: '/rutinas',
    go: 'Ir a Rutinas',
  },
  qr: {
    title: 'Imprima el código QR',
    why: 'La persona escanea el código con la app y queda vinculada a este gimnasio. Usted le asigna su rutina y la ve en el celular.',
    how: ['Abra la pestaña “Código QR” del gimnasio.', 'Imprímalo y péguelo en recepción o en el gimnasio.'],
    to: '/mi-gimnasio',
    go: 'Ir al código QR',
  },
}

/**
 * Tutorial guiado: una tarjeta fija, hecha con HTML y CSS, que acompaña al
 * propietario por las pantallas hasta que el gimnasio está listo para trabajar.
 * Avanza sola: el siguiente paso es el primero que el servidor aún no ve hecho.
 */
export default function TutorialCoach() {
  const { can, gym } = useSession()
  const { sedeId } = useSede()
  const { pathname, search } = useLocation()
  const [guide, setGuide] = useState<api.Onboarding | null>(null)
  const key = `recallyah-gym-tutorial-${gym?.id}-${sedeId ?? 'all'}`
  const [min, setMin] = useState(() => {
    try {
      return localStorage.getItem(key) === 'min'
    } catch {
      return false
    }
  })
  const enabled = can('plans:write')

  // Al cambiar de gimnasio, olvida de inmediato el tutorial del anterior y re-lee
  // su estado minimizado (cada gimnasio recuerda el suyo). Sin esto, el tutorial de
  // un gimnasio aparecía en otro ("se mezclan").
  useEffect(() => {
    setGuide(null)
    try {
      setMin(localStorage.getItem(key) === 'min')
    } catch {
      setMin(false)
    }
  }, [key])

  // Re-consulta el avance del gimnasio ACTUAL (incluye gym.id: cada gym el suyo).
  useEffect(() => {
    if (!enabled) {
      setGuide(null)
      return
    }
    let alive = true
    api.onboarding(sedeId).then(
      (g) => alive && setGuide(g),
      () => alive && setGuide(null),
    )
    return () => {
      alive = false
    }
  }, [enabled, pathname, search, gym?.id, sedeId])

  if (!enabled || !guide || guide.complete) return null
  // Modelo "solo rutinas": los pasos de planes y clientes no aplican.
  const todo = guide.steps.filter((s) => s.key !== 'login' && s.key !== 'plans' && s.key !== 'members')
  const current = todo.find((s) => !s.done)
  if (!current) return null
  const lesson = LESSONS[current.key as Key]
  // El paso del QR puede volver a aparecer para una sede nueva: va directo a su cartel, no al general.
  const to = current.key === 'qr' && current.branchId ? `/mi-gimnasio/sedes/${current.branchId}?tab=qr` : lesson.to
  const n = todo.filter((s) => s.done).length + 1
  const here = `${pathname}${search}` === to || (to.includes('?') ? false : pathname === to)

  const toggle = (next: boolean) => {
    setMin(next)
    try {
      localStorage.setItem(key, next ? 'min' : 'open')
    } catch {
      /* sin almacenamiento: solo no recuerda el estado */
    }
  }

  if (min)
    return (
      <button className="coach-pill" onClick={() => toggle(false)} aria-label="Abrir el tutorial">
        <GraduationCap size={18} aria-hidden />
        Tutorial · {n} de {todo.length}
      </button>
    )

  return (
    <aside className="coach" aria-label="Tutorial">
      <div className="coach-head">
        <span className="coach-step">
          <GraduationCap size={16} aria-hidden /> Tutorial · Paso {n} de {todo.length}
        </span>
        <button className="coach-min" onClick={() => toggle(true)} aria-label="Minimizar el tutorial">
          <ChevronDown size={18} aria-hidden />
        </button>
      </div>
      <div className="coach-bar" aria-hidden>
        {todo.map((s) => (
          <i key={s.key} className={s.done ? 'on' : s.key === current.key ? 'now' : ''} />
        ))}
      </div>
      <h3>{lesson.title}</h3>
      <p className="coach-why">{lesson.why}</p>
      <ol>
        {lesson.how.map((h) => (
          <li key={h}>{h}</li>
        ))}
      </ol>
      {here ? (
        <p className="coach-here">Está en la pantalla correcta. Al terminar, este tutorial pasa solo al siguiente paso.</p>
      ) : (
        <Link to={to} className="btn btn-primary no-underline">
          {lesson.go}
        </Link>
      )}
    </aside>
  )
}
