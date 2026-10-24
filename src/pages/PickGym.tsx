import { useState } from 'react'
import { useSession } from '../data/session'
import { ROLE_LABEL } from '../lib/format'

/** Cuenta sin gimnasio: abre el suyo con un clic. Personal de más de uno: elige en cuál entra. */
export default function PickGym() {
  const { gyms, chooseGym, createGym, logout, email } = useSession()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const empty = !gyms || gyms.length === 0

  const open = async () => {
    setBusy(true)
    setError(null)
    try {
      await createGym()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo abrir el gimnasio.')
      setBusy(false)
    }
  }

  return (
    <main className="grid min-h-screen place-items-center px-6 py-10">
      <div className="panel flex w-full max-w-[520px] flex-col gap-5 p-9">
        {empty ? (
          <>
            <h1>Bienvenido a Recallyah Board</h1>
            <p className="text-ink-2">
              Estamos configurando su gimnasio y, para dejarlo listo, necesitamos su ayuda con unos datos. Es un paso corto. Si usted trabaja en un gimnasio que ya usa Recallyah,
              pídale al propietario que lo agregue con el correo <strong className="text-ink">{email}</strong>.
            </p>
            {error && <p className="font-bold text-late">{error}</p>}
            <button className="btn btn-primary self-start" onClick={open} disabled={busy}>
              {busy ? 'Un momento…' : 'Continuar'}
            </button>
          </>
        ) : (
          <>
            <h1>¿En qué gimnasio va a trabajar?</h1>
            <div className="flex flex-col gap-3">
              {gyms.map((g) => (
                <button key={g.id} className="btn h-auto min-h-[44px] justify-between py-3 text-left" onClick={() => chooseGym(g.id)}>
                  <span className="text-lg">{g.name}</span>
                  <span className="text-ink-2">{ROLE_LABEL[g.role]}</span>
                </button>
              ))}
            </div>
          </>
        )}
        <button className="btn self-start" onClick={logout}>
          Salir
        </button>
      </div>
    </main>
  )
}
