import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import * as api from '../lib/api'
import { ErrorBox, PageHeader, SkeletonDetail, useLoad } from '../components/ui'
import RoutineTab from './members/RoutineTab'
import MeasuresTab, { memberToInput } from './measures/MeasuresTab'

/** Ficha de una persona: sus rutinas (copias suyas, no las plantillas) y su InBody. */
export default function ClientDetail() {
  const { id = '' } = useParams()
  const member = useLoad(() => api.member(id), [id])

  // Quien se mide por InBody entra al seguimiento: así su última medición sale en la lista.
  useEffect(() => {
    const m = member.data
    if (m && !m.inbody) void api.updateMember(m.id, { ...memberToInput(m), inbody: true, inbodyEveryWeeks: m.inbodyEveryWeeks ?? 4 }).catch(() => undefined)
  }, [member.data?.id])

  if (member.loading && !member.data) return <SkeletonDetail />
  if (member.error || !member.data) return <ErrorBox text={member.error ?? 'No se encontró a esta persona.'} onRetry={member.reload} />
  const m = member.data

  return (
    <>
      <PageHeader
        back={
          <Link to="/clientes" className="btn btn-ghost -ml-3">
            <ArrowLeft size={16} aria-hidden />
            Clientes
          </Link>
        }
        title={m.fullName}
        subtitle={m.email}
      />
      <div className="flex flex-col gap-10">
        <RoutineTab memberId={id} onChange={member.reload} />
        <MeasuresTab member={m} onMemberChange={member.reload} simple />
      </div>
    </>
  )
}
