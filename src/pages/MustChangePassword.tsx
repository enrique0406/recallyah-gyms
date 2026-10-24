import { useState } from 'react'
import type { FormEvent } from 'react'
import { useSession } from '../data/session'
import { TextField } from '../components/ui'
import AuthLayout from './AuthLayout'

/** Primer login con la contraseña que inventó Recallyah: obligatorio antes de ver el panel. */
export default function MustChangePassword() {
  const { completePasswordChange, logout } = useSession()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (newPassword !== confirm) {
      setError('Las contraseñas no coinciden.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await completePasswordChange(currentPassword, newPassword)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar la contraseña.')
      setBusy(false)
    }
  }

  return (
    <AuthLayout>
      <form onSubmit={submit} className="login-fields">
        <div>
          <h1>Cree su contraseña</h1>
          <p className="mt-1.5 text-ink-2">Por seguridad, antes de entrar elija una contraseña propia.</p>
        </div>
        <TextField
          label="Contraseña que le dieron"
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          required
          autoFocus
        />
        <TextField
          label="Contraseña nueva"
          type="password"
          autoComplete="new-password"
          minLength={8}
          hint="Mínimo 8 caracteres."
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          required
        />
        <TextField
          label="Repetir contraseña nueva"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          required
        />
        {error && (
          <p className="login-error" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn-primary login-submit" disabled={busy}>
          {busy ? 'Guardando…' : 'Guardar y entrar'}
        </button>
        <button type="button" className="btn btn-link login-link" onClick={logout}>
          Salir
        </button>
      </form>
    </AuthLayout>
  )
}
