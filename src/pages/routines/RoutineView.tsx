import type { Routine } from '../../lib/api'
import { daysText } from '../../lib/week'
import { MUSCLE_LABEL, restText } from '../../lib/format'

/** La rutina de solo lectura, tal como la va a ver el cliente. */
export default function RoutineView({ routine }: { routine: Routine }) {
  if (routine.blocks.length === 0) return <p className="text-ink-2">Esta rutina está vacía.</p>
  return (
    <div className="grid grid-cols-2 gap-5 max-lg:grid-cols-1">
      {routine.blocks.map((b, i) => (
        <section key={b.id ?? i} className="panel p-5">
          <h3 className="mb-1">{b.name || daysText(b.days ?? []) || `Carpeta ${i + 1}`}</h3>
          <p className="mb-3 text-sm text-ink-2">{b.name ? daysText(b.days ?? []) : ''}</p>
          <ol className="m-0 flex list-none flex-col gap-2 p-0">
            {b.exercises.map((e, j) => (
              <li key={e.id ?? j} className="flex items-baseline justify-between gap-3 border-t border-line pt-2 first:border-t-0 first:pt-0">
                <span>
                  <span className="font-bold">{e.name}</span>
                  <span className="ml-2 text-sm text-ink-2">{MUSCLE_LABEL[e.muscleGroup]}</span>
                  {e.note && <span className="block text-sm text-ink-2">{e.note}</span>}
                </span>
                <span className="shrink-0 text-right text-sm">
                  <strong className="text-base">
                    {e.sets} × {e.reps}
                  </strong>
                  <span className="block text-ink-2">descanso {restText(e.restSec)}</span>
                </span>
              </li>
            ))}
            {b.exercises.length === 0 && <li className="text-ink-3">Sin ejercicios</li>}
          </ol>
        </section>
      ))}
    </div>
  )
}
