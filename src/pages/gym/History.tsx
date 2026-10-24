import { useState } from 'react'
import * as api from '../../lib/api'
import type { Permission } from '../../lib/api'
import { useSession } from '../../data/session'
import { useToast } from '../../components/toast'
import { ErrorBox, Loading, useLoad } from '../../components/ui'

const fechaHora = (iso: string) =>
  new Date(iso).toLocaleString('es', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

// Qué se puede restaurar desde acá: una fila por tipo reversible. `can` es el
// MISMO permiso que ya protege la ruta real de restaurar (ver gym.controllers.ts),
// así que alguien sin ese permiso ni ve el botón. Agregar un nuevo tipo reversible
// es sumar una fila acá + registrarlo en el backend (gym-audit.service.ts).
const RESTORE_ACTIONS: Record<string, { can: Permission; run: (id: string) => Promise<unknown> }> = {
  'member.remove': { can: 'members:delete', run: api.restoreMember },
  'staff.remove': { can: 'staff:write', run: api.reactivateStaff },
  'exercise.remove': { can: 'routines', run: api.restoreExercise },
  'routine.archive': { can: 'routines', run: api.restoreRoutine },
  'question.archive': { can: 'settings', run: api.restoreQuestion },
  'measurement.remove': { can: 'measurements', run: api.restoreMeasurement },
}

/** Quién hizo qué y cuándo: personal, cobros, QR, y lo que hace Recallyah con este gimnasio. */
export default function History() {
  const { data, error, loading, reload } = useLoad(api.audit, [])
  const { can } = useSession()
  const toast = useToast()
  const [busy, setBusy] = useState<string | null>(null)

  if (loading && !data) return <Loading />
  if (error || !data) return <ErrorBox text={error ?? 'No se pudo cargar.'} onRetry={reload} />

  const restore = async (h: api.HistoryEvent) => {
    const entry = h.restore && RESTORE_ACTIONS[h.restore.kind]
    if (!entry) return
    setBusy(h.id)
    try {
      await entry.run(h.restore!.id)
      toast.show('Restaurado.')
      reload()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo restaurar.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <section>
      <h2 className="mb-1 text-xl">Historial de hechos</h2>
      <p className="mb-4 text-ink-2">Cada cambio importante del panel queda acá: quién lo hizo y cuándo.</p>
      {data.length === 0 ? (
        <p className="panel m-0 p-5 text-ink-2">Todavía no hay hechos registrados.</p>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {data.map((h) => {
            const entry = h.restore && RESTORE_ACTIONS[h.restore.kind]
            const allowed = entry && can(entry.can)
            return (
              <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 p-3.5">
                <div className="min-w-0">
                  <p className="m-0 text-[15px]">{h.summary}</p>
                  <p className="m-0 text-sm text-ink-3">
                    {fechaHora(h.createdAt)} · {h.actorEmail}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {h.source === 'admin' && <span className="sede-tag">Recallyah</span>}
                  {allowed && (
                    <button type="button" className="btn btn-sm" disabled={busy === h.id} onClick={() => void restore(h)}>
                      {busy === h.id ? 'Restaurando…' : 'Restaurar'}
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
