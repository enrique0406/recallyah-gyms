import { useState } from 'react'
import type { FormEvent } from 'react'
import { useSession } from '../data/session'
import { useToast } from '../components/toast'
import { TextField } from '../components/ui'

export default function Profile() {
  const { email, name } = useSession()

  return (
    <>
      <header className="gym-hero">
        <p className="gym-hero-kicker">{name || email}</p>
        <h1>Perfil</h1>
      </header>
      <div className="flex flex-col gap-8">
        <PasswordForm />
      </div>
    </>
  )
}

function PasswordForm() {
  const { completePasswordChange } = useSession()
  const toast = useToast()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (newPassword !== confirm) {
      toast.error('Las contraseñas no coinciden.')
      return
    }
    setBusy(true)
    try {
      await completePasswordChange(currentPassword, newPassword)
      toast.show('Contraseña actualizada.')
      setCurrentPassword('')
      setNewPassword('')
      setConfirm('')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo cambiar la contraseña.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section>
      <h2 className="mb-1 text-xl">Cambiar contraseña</h2>
      <p className="mb-3 text-ink-2">Su acceso al panel.</p>
      <form onSubmit={submit} className="panel flex max-w-md flex-col gap-4 p-5">
        <TextField
          label="Contraseña actual"
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          required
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
        <button className="btn btn-primary self-start" disabled={busy}>
          {busy ? 'Guardando…' : 'Guardar'}
        </button>
      </form>
    </section>
  )
}
