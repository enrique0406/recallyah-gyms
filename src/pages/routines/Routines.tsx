import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Copy, Pencil, Plus, Trash2, UserPlus } from 'lucide-react'
import * as api from '../../lib/api'
import { daysText } from '../../lib/week'
import { useSede } from '../../data/sede'
import { SedeTag } from '../../components/SedeBar'
import type { RoutineSummary } from '../../lib/api'
import { useToast } from '../../components/toast'
import { Confirm, Empty, ErrorBox, PageHeader, SkeletonCards, useLoad } from '../../components/ui'
import AssignDialog from './AssignDialog'

/** Lista de plantillas: Editar, Duplicar, Asignar a cliente. */
export default function Routines() {
  const nav = useNavigate()
  const toast = useToast()
  const { sedeId } = useSede()
  const { data, error, loading, reload } = useLoad(() => api.routines(sedeId), [sedeId])
  const [assign, setAssign] = useState<RoutineSummary | null>(null)
  const [remove, setRemove] = useState<RoutineSummary | null>(null)

  return (
    <>
      <PageHeader
        title="Rutinas"
        subtitle="Arme una rutina una vez y asígnela a todos los clientes que quiera."
        action={
          <Link to="/rutinas/nueva" className="btn btn-primary">
            <Plus size={17} aria-hidden />
            Nueva rutina
          </Link>
        }
      />

      {loading && !data && <SkeletonCards />}
      {error && <ErrorBox text={error} onRetry={reload} />}
      {data && data.length === 0 && (
        <Empty title="Todavía no hay rutinas">
          Cree la primera con el botón “Nueva rutina”. Por ejemplo: “Principiante 3 días” o “Pérdida de grasa”.
        </Empty>
      )}

      {data && data.length > 0 && (
        <div className="flex flex-col gap-4">
          {data.map((r) => (
            <article key={r.id} className="panel flex flex-wrap items-center justify-between gap-4 p-6">
              <div className="min-w-0">
                <h2 className="truncate">{r.name}</h2>
                <SedeTag id={r.branchId} />
                <p className="mt-1 text-ink-2">
                  {r.days.length > 0 ? `${daysText(r.days)} · ` : ''}
                  {r.exercises} ejercicios.{' '}
                  {r.assignedTo === 0 ? 'Nadie la tiene todavía.' : r.assignedTo === 1 ? 'La tiene 1 cliente.' : `La tienen ${r.assignedTo} clientes.`}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button className="btn" onClick={() => setAssign(r)}>
                  <UserPlus size={14} aria-hidden />
                  Asignar a cliente
                </button>
                <Link to={`/rutinas/${r.id}`} className="btn">
                  <Pencil size={15} aria-hidden />
                  Editar
                </Link>
                <button
                  className="btn"
                  onClick={async () => {
                    const c = await api.duplicateRoutine(r.id)
                    toast.show('Rutina duplicada.')
                    nav(`/rutinas/${c.id}`)
                  }}
                >
                  <Copy size={15} aria-hidden />
                  Duplicar
                </button>
                <button className="btn btn-ghost" aria-label={`Eliminar ${r.name}`} title="Eliminar" onClick={() => setRemove(r)}>
                  <Trash2 size={14} aria-hidden />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {assign && (
        <AssignDialog
          routine={assign}
          onClose={() => setAssign(null)}
          onDone={(n) => {
            setAssign(null)
            toast.show(`Rutina asignada a ${n} ${n === 1 ? 'persona' : 'personas'}.`)
            reload()
          }}
        />
      )}
      {remove && (
        <Confirm
          title={`¿Eliminar “${remove.name}”?`}
          confirmLabel="Eliminar rutina"
          danger
          onClose={() => setRemove(null)}
          onConfirm={async () => {
            await api.archiveRoutine(remove.id)
            toast.show('Rutina eliminada.', {
              undo: async () => {
                await api.restoreRoutine(remove.id)
                reload()
              },
            })
            reload()
          }}
        >
          Los clientes que ya la tienen la siguen viendo igual. Solo deja de aparecer en esta lista.
        </Confirm>
      )}
    </>
  )
}
