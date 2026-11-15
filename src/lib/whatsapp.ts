import type { PayStatus } from './api'

/**
 * Arma el enlace de WhatsApp (wa.me) con el número y, si se pasa, un mensaje.
 * Mercados soportados: Costa Rica (8 dígitos → 506) y México (10 dígitos → 52).
 * Si el número ya trae el código de país (más largo), se usa tal cual.
 */
export function waUrl(phone: string | null | undefined, message?: string): string | null {
  let d = (phone ?? '').replace(/\D/g, '')
  if (!d) return null
  if (d.length === 8) d = '506' + d
  else if (d.length === 10) d = '52' + d
  const q = message ? `?text=${encodeURIComponent(message)}` : ''
  return `https://wa.me/${d}${q}`
}

/**
 * Mensaje amable de recordatorio de pago. Devuelve null si el cliente está al
 * día (no hay nada que recordar).
 */
export function payReminder(gymName: string, memberName: string, status: PayStatus): string | null {
  const gym = gymName || 'su gimnasio'
  const name = memberName.split(' ')[0] || memberName
  if (status === 'overdue')
    return `Hola ${name}, le saluda ${gym}. Le recordamos que su mensualidad ya venció. Puede ponerla al día la próxima vez que venga al gimnasio. ¡Muchas gracias! 💪`
  if (status === 'soon')
    return `Hola ${name}, le saluda ${gym}. Le recordamos que su mensualidad está por vencer. Puede pagarla la próxima vez que venga al gimnasio. ¡Muchas gracias! 💪`
  return null
}
