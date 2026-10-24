/** Solo operamos en Costa Rica y México: cada país trae su moneda, zonas y formato de teléfono. */
export const MARKETS: Record<string, { name: string; currency: string; zones: Array<[string, string]>; phone: string; address: string }> = {
  CR: {
    name: 'Costa Rica',
    currency: 'CRC',
    zones: [['America/Costa_Rica', 'Costa Rica (UTC−6)']],
    phone: '+506 8888 0000',
    address: 'Ej.: San José, Barrio Escalante',
  },
  MX: {
    name: 'México',
    currency: 'MXN',
    zones: [
      ['America/Mexico_City', 'Centro: CDMX, Guadalajara, Monterrey'],
      ['America/Cancun', 'Sureste: Cancún, Quintana Roo'],
      ['America/Hermosillo', 'Sonora'],
      ['America/Tijuana', 'Noroeste: Tijuana, Baja California'],
    ],
    phone: '+52 55 1234 5678',
    address: 'Ej.: Col. Roma Norte, Ciudad de México',
  },
}
export const COUNTRIES = Object.entries(MARKETS).map(([v, m]): [string, string] => [v, m.name])
export const CURRENCIES: Array<[string, string]> = [
  ['CRC', 'Colones costarricenses (₡)'],
  ['MXN', 'Pesos mexicanos ($)'],
]
export const marketOf = (country: string) => MARKETS[country] ?? MARKETS.CR

