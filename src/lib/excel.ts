import type { Branch, MemberRow, Plan } from './api'
import { dueText } from './format'

// Archivos de Excel del panel: la plantilla para importar y la lista de clientes para exportar.
// Siempre se arman para la sede que el dueño está viendo.

const bold = (v: string) => ({ value: v, fontWeight: 'bold' as const })

const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/**
 * Plantilla para importar. Con una sede elegida no lleva columna "Sede" (todos entran a esa
 * sede) y la hoja "Planes" trae solo los planes que sirven ahí. Con todas las sedes, la columna
 * "Sede" sirve para repartirlos y la hoja lista las sedes.
 */
export async function downloadTemplate(sede: Branch | null, plans: Plan[], branches: Branch[]) {
  const { default: writeExcelFile } = await import('write-excel-file/browser')
  const usable = plans.filter((p) => p.active && (!sede || !p.branchId || p.branchId === sede.id))
  const head = ['Nombre completo *', 'Correo *', 'Teléfono', 'Cédula', 'Plan', ...(sede ? [] : ['Gimnasio']), 'Fecha de inicio', 'Pagado hasta', 'Notas']
  const example = [
    'Ana Mora Solís',
    'ana@correo.com',
    '8888-0000',
    '1-1111-0222',
    usable[0]?.name ?? 'Mensual',
    ...(sede ? [] : [branches[0]?.name ?? 'Gimnasio principal']),
    '2026-10-01',
    '',
    'Le duele la rodilla',
  ]
  const lines = Math.max(usable.length, sede ? 0 : branches.length, 1)
  const list = [
    [bold('Planes que puede usar'), ...(sede ? [] : [bold('Gimnasios que puede usar')])],
    ...Array.from({ length: lines }, (_, i) => [usable[i]?.name ?? '', ...(sede ? [] : [branches[i]?.name ?? ''])]),
  ]
  await writeExcelFile([
    { data: [head.map(bold), example], sheet: 'Clientes' },
    { data: list, sheet: 'Planes' },
  ] as never).toFile(`plantilla-clientes-${slug(sede?.name ?? 'todos-los-gimnasios')}.xlsx`)
}

const STATUS = { ok: 'Al día', soon: 'Por vencer', overdue: 'Vencido' } as const

/** Lista de clientes tal como se está viendo (sede, filtro y búsqueda). */
export async function exportClients(rows: MemberRow[], sede: Branch | null, today: string) {
  const { default: writeExcelFile } = await import('write-excel-file/browser')
  const head = ['Nombre', 'Correo', 'Teléfono', 'Gimnasio', 'Plan', 'Pagado hasta', 'Estado', 'Rutina', 'Usa la app', 'Por revisar']
  const data = rows.map((m) => [
    m.fullName,
    m.email,
    m.phone ?? '',
    m.branch?.name ?? '',
    m.plan?.name ?? '',
    m.dueDate,
    m.leaveDate ? `Baja el ${m.leaveDate}` : (STATUS[m.status] ?? '') + (m.status === 'ok' ? '' : ` · ${dueText(m.dueDate)}`),
    m.routine?.name ?? '',
    m.usesApp ? 'Sí' : 'No',
    m.reviewNotes ?? '',
  ])
  await writeExcelFile([head.map(bold), ...data] as never).toFile(`clientes-${slug(sede?.name ?? 'todos-los-gimnasios')}-${today}.xlsx`)
}
