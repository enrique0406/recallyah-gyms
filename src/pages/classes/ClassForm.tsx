import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import ClassWizard from './ClassWizard'

/** Rutas /clases/nueva y /clases/:id/editar: los pasos en una página completa de la sección. */
export default function ClassForm() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const nav = useNavigate()
  return (
    <>
      <ClassWizard id={id} initialDay={params.get('dia')} onClose={() => nav(id ? `/clases/${id}` : '/clases')} onSaved={(cid) => nav(`/clases/${cid}`, { replace: true })} />
    </>
  )
}
