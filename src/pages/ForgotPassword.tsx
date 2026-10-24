import { useState } from 'react'
import type { FormEvent } from 'react'
import { MailCheck } from 'lucide-react'
import * as api from '../lib/api'
import { TextField } from '../components/ui'
import AuthLayout from './AuthLayout'

/** Pide el correo de recuperación (lo envía el backend de Recallyah). */
export default function ForgotPassword({ initialEmail, onBack }: { initialEmail: string; onBack: () => void }) {
  const [email, setEmail] = useState(initialEmail)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api.forgotPassword(email.trim())
      setSent(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo enviar el correo.')
    }
    setBusy(false)
  }

  return (
    <AuthLayout>
      {sent ? (
        <div className="login-fields">
          <MailCheck size={48} className="text-accent" aria-hidden />
          <h1>Revise su correo</h1>
          <p className="text-ink-2">
            Si <strong>{email}</strong> tiene una cuenta, le enviamos un enlace para elegir una contraseña nueva. Puede tardar unos minutos.
          </p>
          <button type="button" className="btn btn-primary login-submit" onClick={onBack}>
            Volver a entrar
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="login-fields">
          <div>
            <h1>Nueva contraseña</h1>
            <p className="mt-1.5 text-ink-2">Escriba su correo y le enviamos un enlace para elegir una nueva.</p>
          </div>
          <TextField label="Correo" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
          {error && (
            <p className="login-error" role="alert">
              {error}
            </p>
          )}
          <button className="btn btn-primary login-submit" disabled={busy}>
            {busy ? 'Enviando…' : 'Enviar enlace'}
          </button>
          <button type="button" className="btn btn-link login-link" onClick={onBack}>
            Volver
          </button>
        </form>
      )}
    </AuthLayout>
  )
}
