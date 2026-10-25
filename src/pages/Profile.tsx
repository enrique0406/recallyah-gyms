import { useState } from 'react'
import type { FormEvent } from 'react'
import { useSession } from '../data/session'
import { useToast } from '../components/toast'
import { TextField } from '../components/ui'

/** Perfil: lo mínimo para que cualquiera del equipo pueda cambiar su propia contraseña. */
export default function Profile() {
  const { email, name, completePasswordChange } = useSession()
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
    <>
      <header className="gym-hero">
        <p className="gym-hero-kicker">{name || email}</p>
        <h1>Perfil</h1>
      </header>
      <section className="panel max-w-md p-5">
        <h2 className="mb-3 text-xl">Cambiar contraseña</h2>
        <form onSubmit={submit} className="flex flex-col gap-4">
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
    </>
  )
}
