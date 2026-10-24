// Un color estable por sede (mismo id → mismo color siempre), para distinguirlas
// de un vistazo en el selector, la lista de sedes y las tarjetas de clientes/clases.
const PALETTE = ['#8e2f4b', '#22334a', '#3f6b4f', '#9c6b1f', '#5a4b8e', '#1f7a7a', '#a14b2f', '#4b5c8e']

export function sedeColor(id: string): string {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return PALETTE[h % PALETTE.length]
}
