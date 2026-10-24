import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import * as api from '../../lib/api'
import type { ClassFields } from '../../lib/api'
import { ErrorBox, Loading, PageHeader, useLoad } from '../../components/ui'
import { useToast } from '../../components/toast'
import { useSession } from '../../data/session'
import FieldsEditor, { cleanFields } from './FieldsEditor'

// Datos que pide el gimnasio al apuntarse a una clase. Valen para todas las clases;
// al crear una clase se pueden ajustar solo para esa.
export default function ClassConfig() {
  const { can } = useSession()
  const toast = useToast()
  const { data, error, reload } = useLoad(api.classConfig, [])
  const [fields, setFields] = useState<ClassFields | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (data) setFields(data)
  }, [data])

  if (error && !data) return <ErrorBox text={error} onRetry={reload} />
  if (!fields) return <Loading />

  const save = async () => {
    setSaving(true)
    try {
      setFields(await api.saveClassConfig(cleanFields(fields)))
      toast.show('Guardado. Las próximas clases piden estos datos.')
    } catch {
      toast.error('No se pudo guardar. Intentar de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader
        back={
          <Link to="/clases" className="inline-flex items-center gap-1 text-ink-2">
            <ChevronLeft size={16} aria-hidden />
            Clases
          </Link>
        }
        title="Datos que pide el gimnasio"
        subtitle="Elija qué le pide la app a quien se apunta. El formulario se arma solo con lo que usted active."
        action={
          can('members:write') && (
            <button className="btn btn-primary" disabled={saving} onClick={() => void save()}>
              Guardar
            </button>
          )
        }
      />
      <div className="max-w-3xl">
        <FieldsEditor value={fields} onChange={setFields} />
      </div>
    </>
  )
}
