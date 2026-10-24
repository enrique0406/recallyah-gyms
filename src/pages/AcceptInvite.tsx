import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import * as api from '../lib/api'
import { Loading, TextField } from '../components/ui'
import { ROLE_LABEL } from '../lib/format'
import AuthLayout from './AuthLayout'

/** Pantalla del enlace de invitación: el dueño o su equipo fijan su contraseña. */
export default function AcceptInvite({ token }: { token: string }) {
  const [info, setInfo] = useState<api.InvitePreview | null>(null)
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [fatal, setFatal] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    api
      .invitePreview(token)
      .then((i) => {
        setInfo(i)
        setName(i.name ?? '')
      })
      .catch((e) => setFatal(e instanceof Error ? e.message : 'La invitación no es válida.'))
  }, [token])

  const goLogin = () => window.location.assign('/')

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (info && !info.hasAccount && password !== again) return setError('Las contraseñas no son iguales.')
    setBusy(true)
    setError(null)
    try {
      await api.acceptInvite(token, { password: info?.hasAccount ? undefined : password, name: name.trim() || undefined })
      setDone(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo aceptar.')
    }
    setBusy(false)
  }

  if (fatal)
    return (
      <AuthLayout>
        <div className="login-fields">
          <h1>Invitación no válida</h1>
          <p className="text-ink-2">{fatal}</p>
          <button className="btn btn-primary login-submit" onClick={goLogin}>
            Ir a entrar
          </button>
        </div>
      </AuthLayout>
    )
  if (!info)
    return (
      <AuthLayout>
        <Loading />
      </AuthLayout>
    )
  if (done)
    return (
      <AuthLayout>
        <div className="login-fields">
          <h1>¡Listo!</h1>
          <p className="text-ink-2">
            Ya forma parte de <strong>{info.gymName}</strong>. Entre con {info.hasAccount ? 'su contraseña de siempre' : 'la contraseña que acaba de elegir'}.
          </p>
          <button className="btn btn-primary login-submit" onClick={goLogin}>
            Entrar al panel
          </button>
        </div>
      </AuthLayout>
    )

  return (
    <AuthLayout>
      <form onSubmit={submit} className="login-fields">
        <div>
          <h1>Bienvenido</h1>
          <p className="mt-1.5 text-ink-2">
            Lo invitaron a <strong>{info.gymName}</strong> como {ROLE_LABEL[info.role].toLowerCase()}.
          </p>
        </div>
        <TextField label="Correo" value={info.email} readOnly />
        <TextField label="Su nombre" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        {info.hasAccount ? (
          <p className="text-ink-2">Ya tiene cuenta de Recallyah con este correo: use su contraseña de siempre para entrar.</p>
        ) : (
          <>
            <TextField label="Elija una contraseña" type="password" autoComplete="new-password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus hint="Mínimo 8 caracteres." />
            <TextField label="Repita la contraseña" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} required />
          </>
        )}
        {error && (
          <p className="login-error" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn-primary login-submit" disabled={busy}>
          {busy ? 'Guardando…' : 'Aceptar invitación'}
        </button>
      </form>
    </AuthLayout>
  )
}
