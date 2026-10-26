import { useNavigate } from 'react-router-dom'
import { ArrowUpCircle } from 'lucide-react'
import { useSession } from '../data/session'
import { PLAN_LABEL, PLAN_LIMIT } from '../lib/qr'
import { Modal } from './ui'

export interface PlanLimitInfo {
  branchId: string
  branchName: string
  plan: 'S' | 'M' | 'L'
  /** Clientes confirmados (sin contar los "por revisar"). */
  count: number
}

/**
 * Devuelve la info del límite si la sede quedó por encima de su plan, o null si va bien.
 * Los "por revisar" no cuentan: `count` debe venir ya sin ellos.
 */
export function overPlan(branch: { id: string; name: string; plan: 'S' | 'M' | 'L' }, count: number): PlanLimitInfo | null {
  if (count <= PLAN_LIMIT[branch.plan]) return null
  return { branchId: branch.id, branchName: branch.name, plan: branch.plan, count }
}

/** Aviso (no bloquea) de que la sede pasó del plan, con botón para actualizarlo. */
export default function PlanLimitModal({ info, onClose }: { info: PlanLimitInfo; onClose: () => void }) {
  const nav = useNavigate()
  const { can } = useSession()
  const limit = PLAN_LIMIT[info.plan]

  return (
    <Modal title="Pasó del plan de este gimnasio" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <div className="plan-limit-badge">
          <span className="plan-limit-count">{info.count}</span>
          <span>
            clientes en <strong>{info.branchName}</strong>
          </span>
        </div>
        <p className="m-0 text-ink-2">
          El plan <strong className="text-ink">{PLAN_LABEL[info.plan]}</strong> admite hasta{' '}
          <strong className="text-ink">{limit}</strong>. Puede seguir trabajando, pero para no quedar corto le conviene
          subir de plan.
        </p>
        <div className="flex flex-wrap justify-end gap-3">
          <button className="btn" onClick={onClose}>
            Entendido
          </button>
          {can('gym:edit') && (
            <button
              className="btn btn-primary"
              onClick={() => {
                onClose()
                nav(`/mi-gimnasio/sedes/${info.branchId}?plan=1`)
              }}
            >
              <ArrowUpCircle size={16} aria-hidden />
              Actualizar plan
            </button>
          )}
        </div>
      </div>
    </Modal>
  )
}
