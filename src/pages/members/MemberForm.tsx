import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import * as api from '../../lib/api'
import { useSede } from '../../data/sede'
import PlanLimitModal, { overPlan, type PlanLimitInfo } from '../../components/PlanLimitModal'
import MemberWizard from './MemberWizard'

/** Rutas /miembros/nuevo y /miembros/:id/editar: los pasos en una página completa de la sección. */
export default function MemberForm() {
  const { id } = useParams()
  const nav = useNavigate()
  const { sedeId, branches } = useSede()
  const [over, setOver] = useState<{ info: PlanLimitInfo; memberId: string } | null>(null)

  // Al agregar (no al editar), si la sede queda por encima de su plan, se avisa antes de seguir.
  const afterSave = async (mid: string) => {
    const branch = branches.find((b) => b.id === sedeId)
    if (id || !branch) return nav(`/miembros/${mid}`, { replace: true })
    try {
      const h = await api.home(sedeId)
      const info = overPlan(branch, h.total - h.toReview)
      if (info) return setOver({ info, memberId: mid })
    } catch {
      /* si falla el conteo, no bloqueamos el alta */
    }
    nav(`/miembros/${mid}`, { replace: true })
  }

  return (
    <>
      <MemberWizard id={id} onClose={() => nav(id ? `/miembros/${id}` : '/miembros')} onSaved={(mid) => void afterSave(mid)} />
      {over && (
        <PlanLimitModal
          info={over.info}
          onClose={() => {
            const mid = over.memberId
            setOver(null)
            nav(`/miembros/${mid}`, { replace: true })
          }}
        />
      )}
    </>
  )
}
