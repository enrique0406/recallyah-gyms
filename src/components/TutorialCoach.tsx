import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ChevronDown, GraduationCap } from 'lucide-react'
import * as api from '../lib/api'
import { useSession } from '../data/session'
import { useSede } from '../data/sede'

type Key = Exclude<api.Onboarding['steps'][number]['key'], 'login'>

/** Cada paso explica qué hacer y por qué importa, en el orden en que un gimnasio necesita arrancar. */
const LESSONS: Record<Key, { title: string; why: string; how: string[]; to: string; go: string }> = {
  info: {
    title: 'Complete los datos de su gimnasio',
    why: 'Es lo que ven sus clientes en la app: el nombre, dónde queda y cuándo abre.',
    how: ['En Gimnasios, presione “Completar” en su gimnasio.', 'Presione “Completar datos” y responda los tres pasos: nombre y dirección, contacto, horario.', 'Al terminar verá aquí toda la información guardada.'],
    to: '/mi-gimnasio',
    go: 'Ir a Mis gimnasios',
  },
  plans: {
    title: 'Cree su primer plan',
    why: 'Cada cliente tiene un plan, y de ahí sale cuánto se le cobra.',
    how: ['Presione “Nuevo plan”.', 'Escriba un nombre, por ejemplo “Mensual”.', 'Ponga el precio y guarde.'],
    to: '/planes',
    go: 'Ir a Planes',
  },
  members: {
    title: 'Registre a sus clientes',
    why: 'Con ellos el panel le dice quién pagó y a quién cobrar.',
    how: ['Uno por uno con “Nuevo cliente”, o todos juntos desde un Excel con “Importar”.', 'Elija su plan y la fecha de pago.'],
    to: '/miembros',
    go: 'Ir a Clientes',
  },
  routine: {
    title: 'Arme una rutina',
    why: 'Se asigna al cliente y le llega a su app. Usted la arma una vez y la reutiliza.',
    how: ['Presione “Nueva rutina”.', 'Cree una carpeta por día de entrenamiento (ej.: Brazo), marque sus días y agregue los ejercicios.', 'Después podrá asignarla desde la ficha de cada cliente.'],
    to: '/rutinas',
    go: 'Ir a Rutinas',
  },
  qr: {
    title: 'Identifique a sus clientes con el código QR',
    why: 'El cliente escanea el código con la app y queda vinculado a este gimnasio: así usted lo identifica. Cada gimnasio tiene el suyo.',
    how: ['Abra la pestaña “Código QR” del gimnasio.', 'Muéstrelo en recepción o imprímalo para que el cliente lo escanee.'],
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
  const todo = guide.steps.filter((s) => s.key !== 'login')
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
