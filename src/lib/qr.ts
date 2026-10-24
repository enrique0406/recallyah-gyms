const QR_BASE = ((import.meta.env.VITE_QR_BASE_URL as string | undefined) ?? 'https://recallyah.com/gym').replace(/\/+$/, '')

/** Enlace que codifica el QR de una sede: la app lo abre y vincula al cliente. */
export const qrUrl = (token: string) => `${QR_BASE}/${token}`

export const PLAN_LABEL: Record<'S' | 'M' | 'L', string> = {
  S: 'Hasta 25 clientes',
  M: 'De 26 a 120 clientes',
  L: 'Más de 120 clientes',
}

export const PLAN_LIMIT: Record<'S' | 'M' | 'L', number> = { S: 25, M: 120, L: Infinity }
