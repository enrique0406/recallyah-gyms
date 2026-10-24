import * as api from '../../lib/api'
import { ErrorBox, Loading, useLoad } from '../../components/ui'

const fmt = (n: number, currency: string) => (currency === 'MXN' ? `$${n.toLocaleString('es-MX')}` : `₡${n.toLocaleString('es-CR')}`)

/** Lo que Recallyah le cobra a este negocio al mes: plan de cada sede + personal que pasa el cupo. */
export default function BillingSummary() {
  const { data, error, loading, reload } = useLoad(api.billing, [])

  if (loading && !data) return <Loading />
  if (error || !data) return <ErrorBox text={error ?? 'No se pudo cargar.'} onRetry={reload} />

  const { currency, branches, capacity, total } = data

  return (
    <section className="panel mb-6 p-5">
      <h2 className="mb-3 text-lg">Lo que paga a Recallyah al mes</h2>
      <ul className="mb-3 divide-y divide-line text-sm">
        {branches.map((b) => (
          <li key={b.id} className="flex justify-between gap-3 py-1.5">
            <span>
              {b.name} · Plan {b.planName}
            </span>
            <span className="tnum shrink-0">{fmt(b.price, currency)}</span>
          </li>
        ))}
        {capacity.extraCount > 0 && (
          <li className="flex justify-between gap-3 py-1.5">
            <span>
              {capacity.extraCount} persona{capacity.extraCount > 1 ? 's' : ''} extra ({fmt(capacity.extraFeePerPerson, currency)} c/u)
            </span>
            <span className="tnum shrink-0">{fmt(capacity.extraFee, currency)}</span>
          </li>
        )}
      </ul>
      <p className="m-0 flex justify-between gap-3 text-base font-semibold">
        <span>Total al mes</span>
        <span className="tnum">{fmt(total, currency)}</span>
      </p>
    </section>
  )
}
