import { useNavigate, useParams } from 'react-router-dom'
import MemberWizard from './MemberWizard'

/** Rutas /miembros/nuevo y /miembros/:id/editar: los pasos en una página completa de la sección. */
export default function MemberForm() {
  const { id } = useParams()
  const nav = useNavigate()
  return (
    <>
      <MemberWizard id={id} onClose={() => nav(id ? `/miembros/${id}` : '/miembros')} onSaved={(mid) => nav(`/miembros/${mid}`, { replace: true })} />
    </>
  )
}
