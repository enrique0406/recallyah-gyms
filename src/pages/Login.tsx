import { useState } from 'react'
import type { FormEvent } from 'react'
import { useSession } from '../data/session'
import { TextField } from '../components/ui'
import AuthLayout from './AuthLayout'
import ForgotPassword from './ForgotPassword'

const DEV_EMAIL = 'a@prueba.com'
const DEV_PASS = 'Demo12345!'

export default function Login() {
  const { login, register } = useSession()
  const [signup, setSignup] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [forgot, setForgot] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      if (import.meta.env.DEV && email.trim() === 'a' && password === 'a') {
        // Atajo SOLO de desarrollo (no existe en el build de producción): cuenta fija, se crea si falta.
        try {
          await login(DEV_EMAIL, DEV_PASS)
        } catch {
          await register(DEV_EMAIL, DEV_PASS)
        }
      } else if (signup) await register(email.trim(), password)
      else await login(email.trim(), password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo entrar.')
      setBusy(false)
    }
  }

  if (forgot) return <ForgotPassword initialEmail={email} onBack={() => setForgot(false)} />

  return (
    <AuthLayout>
      <form onSubmit={submit} className="login-fields">
        <div>
          <h1>{signup ? 'Cree su cuenta' : 'Bienvenido'}</h1>
          <p className="mt-1.5 text-ink-2">{signup ? 'Al entrar le pediremos los datos de su gimnasio.' : 'Entre con la cuenta de Recallyah del gimnasio.'}</p>
        </div>
        <TextField label="Correo" type={import.meta.env.DEV ? 'text' : 'email'} autoComplete="email" placeholder="correo@gimnasio.com" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        <TextField label="Contraseña" type="password" autoComplete={signup ? 'new-password' : 'current-password'} minLength={signup ? 8 : undefined} hint={signup ? 'Mínimo 8 caracteres.' : undefined} value={password} onChange={(e) => setPassword(e.target.value)} required />
        {error && (
          <p className="login-error" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn-primary login-submit" disabled={busy}>
          {busy ? (signup ? 'Creando…' : 'Entrando…') : signup ? 'Crear cuenta' : 'Entrar'}
        </button>
        {signup && (
          <p className="m-0 text-center text-sm text-ink-2">
            Al crear su cuenta acepta los{' '}
            <a href="#/terminos" target="_blank" rel="noreferrer" className="font-bold text-ink underline">
              Términos de Recallyah Board
            </a>
            .
          </p>
        )}
        {!signup && (
          <button type="button" className="btn btn-link login-link" onClick={() => setForgot(true)}>
            ¿Olvidó su contraseña?
          </button>
        )}
        <button
          type="button"
          className="btn btn-link login-link"
          onClick={() => {
            setSignup(!signup)
            setError(null)
          }}
        >
          {signup ? 'Ya tengo cuenta. Entrar' : 'Soy dueño y quiero registrar mi gimnasio'}
        </button>
      </form>
    </AuthLayout>
  )
}
