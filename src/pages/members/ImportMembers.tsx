import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Download, FileSpreadsheet, Upload } from 'lucide-react'
import * as api from '../../lib/api'
import type { ImportResult, ImportRow } from '../../lib/api'
import { useToast } from '../../components/toast'
import { PageHeader, SelectField, useLoad } from '../../components/ui'
import { useSede } from '../../data/sede'
import { downloadTemplate } from '../../lib/excel'

type Field = keyof ImportRow
type Table = { headers: string[]; rows: string[][] }

const FIELDS: Array<{ key: Field; label: string; required?: boolean; names: string[] }> = [
  { key: 'fullName', label: 'Nombre completo', required: true, names: ['nombre', 'nombre completo', 'name', 'cliente', 'socio'] },
  { key: 'email', label: 'Correo', required: true, names: ['correo', 'email', 'e-mail', 'correo electronico', 'mail'] },
  { key: 'phone', label: 'Teléfono', names: ['telefono', 'celular', 'tel', 'phone', 'movil'] },
  { key: 'idNumber', label: 'Cédula', names: ['cedula', 'identificacion', 'id', 'dni'] },
  { key: 'plan', label: 'Plan', names: ['plan', 'membresia', 'tipo de plan'] },
  { key: 'branch', label: 'Sede', names: ['sede', 'sucursal'] },
  { key: 'startDate', label: 'Fecha de inicio', names: ['inicio', 'fecha de inicio', 'empieza', 'ingreso', 'fecha de ingreso'] },
  { key: 'dueDate', label: 'Pagado hasta', names: ['pagado hasta', 'vencimiento', 'vence', 'fecha de vencimiento'] },
  { key: 'notes', label: 'Notas', names: ['notas', 'nota', 'observaciones', 'comentarios'] },
]

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()

const pad = (n: number) => String(n).padStart(2, '0')

/** Fecha de la celda → AAAA-MM-DD (acepta fechas de Excel, 25/12/2026 y 2026-12-25). */
function toDay(v: unknown): string {
  if (v instanceof Date) return v.toISOString().slice(0, 10)
  const s = String(v ?? '').trim()
  const dmy = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/)
  if (dmy) return `${dmy[3]}-${pad(Number(dmy[2]))}-${pad(Number(dmy[1]))}`
  return s
}

function cell(v: unknown): string {
  if (v == null) return ''
  if (v instanceof Date) return toDay(v)
  return String(v).trim()
}

/** CSV sencillo (coma o punto y coma, con comillas). */
function parseCsv(text: string): string[][] {
  const first = text.split(/\r?\n/, 1)[0] ?? ''
  const sep = first.split(';').length > first.split(',').length ? ';' : ','
  const rows: string[][] = []
  let row: string[] = []
  let cur = ''
  let quoted = false
  const t = text.replace(/^﻿/, '')
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (quoted) {
      if (c === '"' && t[i + 1] === '"') {
        cur += '"'
        i++
      } else if (c === '"') quoted = false
      else cur += c
    } else if (c === '"') quoted = true
    else if (c === sep) {
      row.push(cur)
      cur = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++
      row.push(cur)
      rows.push(row)
      row = []
      cur = ''
    } else cur += c
  }
  if (cur !== '' || row.length) {
    row.push(cur)
    rows.push(row)
  }
  return rows
}

async function readFile(file: File): Promise<Table> {
  let raw: unknown[][]
  if (/\.csv$/i.test(file.name)) {
    raw = parseCsv(await file.text())
  } else {
    const { readSheet } = await import('read-excel-file/browser')
    raw = (await readSheet(file)) as unknown[][]
  }
  const rows = raw.map((r) => r.map(cell)).filter((r) => r.some((c) => c !== ''))
  if (rows.length < 2) throw new Error('El archivo no tiene filas de clientes.')
  const [headers, ...body] = rows
  return { headers, rows: body }
}

/** Importar clientes desde Excel en cuatro pasos: archivo, columnas, revisar, importar. */
export default function ImportMembers() {
  const nav = useNavigate()
  const toast = useToast()
  const input = useRef<HTMLInputElement>(null)
  const { sedeId, branches } = useSede()
  const sede = branches.find((b) => b.id === sedeId) ?? null
  const { data: plans } = useLoad(api.plans, [])
  // Con una sede elegida no se pide la columna Sede: todos entran a esa sede.
  const fields = sede ? FIELDS.filter((f) => f.key !== 'branch') : FIELDS
  const [table, setTable] = useState<Table | null>(null)
  const [map, setMap] = useState<Partial<Record<Field, number>>>({})
  const [check, setCheck] = useState<ImportResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const onFile = async (file?: File) => {
    if (!file) return
    setError(null)
    setCheck(null)
    try {
      const t = await readFile(file)
      const auto: Partial<Record<Field, number>> = {}
      for (const f of fields) {
        const i = t.headers.findIndex((h) => f.names.includes(norm(h.replace(/\*/g, ''))))
        if (i >= 0) auto[f.key] = i
      }
      setMap(auto)
      setTable(t)
    } catch (e) {
      setTable(null)
      setError(e instanceof Error ? e.message : 'No se pudo leer el archivo.')
    }
  }

  const rows = (): ImportRow[] =>
    (table?.rows ?? []).map((r) => {
      const get = (k: Field) => (map[k] != null ? r[map[k]!] ?? '' : '')
      return {
        fullName: get('fullName'),
        email: get('email'),
        phone: get('phone'),
        idNumber: get('idNumber'),
        plan: get('plan'),
        branch: get('branch'),
        startDate: toDay(get('startDate')),
        dueDate: toDay(get('dueDate')),
        notes: get('notes'),
      }
    })

  const missing = fields.filter((f) => f.required && map[f.key] == null)

  const run = async (dryRun: boolean) => {
    setBusy(true)
    setError(null)
    try {
      const r = await api.importMembers(rows(), dryRun, sedeId)
      if (dryRun) setCheck(r)
      else {
        toast.show(`${r.imported} ${r.imported === 1 ? 'cliente importado' : 'clientes importados'}.`)
        nav('/miembros')
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo importar.')
    }
    setBusy(false)
  }

  return (
    <>
      <PageHeader
        back={
          <Link to="/miembros" className="btn btn-ghost btn-sm -ml-3">
            <ArrowLeft size={14} aria-hidden />
            Clientes
          </Link>
        }
        title="Importar clientes desde Excel"
        subtitle={sede ? `Los clientes del archivo entrarán a la sede ${sede.name}.` : 'Los clientes se reparten según la columna Sede del archivo.'}
      />

      <div className="flex flex-col gap-8">
        <Step n={1} title="Baje la plantilla y llénela">
          <p className="mb-4 max-w-prose text-lg text-ink-2">
            Una fila por cliente. Solo el nombre y el correo son obligatorios; si falta algo más, el cliente entra igual y queda “por revisar”. Si deja vacío el “pagado hasta”, se calcula con su plan.{' '}
            {sede
              ? `La plantilla es de la sede ${sede.name}: trae sus planes y no lleva columna Sede.`
              : 'La plantilla trae sus planes y sedes; la columna Sede reparte a cada cliente (vacía = sede principal).'}
          </p>
          <button className="btn" onClick={() => void downloadTemplate(sede, plans ?? [], branches)}>
            <Download size={20} aria-hidden />
            Descargar plantilla
          </button>
        </Step>

        <Step n={2} title="Suba su archivo">
          <input ref={input} type="file" accept=".xlsx,.csv" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} aria-label="Archivo de Excel" />
          <button className="btn btn-primary" onClick={() => input.current?.click()}>
            <Upload size={20} aria-hidden />
            {table ? 'Elegir otro archivo' : 'Elegir archivo (.xlsx o .csv)'}
          </button>
          {table && (
            <p className="mt-4 flex items-center gap-2 text-lg">
              <FileSpreadsheet size={22} className="text-accent" aria-hidden />
              Se leyeron <strong>{table.rows.length}</strong> filas.
            </p>
          )}
        </Step>

        {table && (
          <Step n={3} title="Revise las columnas">
            <p className="mb-4 max-w-prose text-lg text-ink-2">Dijimos qué columna es cada dato. Corrija lo que no esté bien.</p>
            <div className="grid grid-cols-3 gap-x-6 gap-y-5 max-xl:grid-cols-2 max-md:grid-cols-1">
              {fields.map((f) => (
                <SelectField
                  key={f.key}
                  label={f.label + (f.required ? ' *' : '')}
                  value={map[f.key] != null ? String(map[f.key]) : ''}
                  onChange={(e) => {
                    setCheck(null)
                    setMap({ ...map, [f.key]: e.target.value === '' ? undefined : Number(e.target.value) })
                  }}
                >
                  <option value="">No viene en el archivo</option>
                  {table.headers.map((h, i) => (
                    <option key={i} value={i}>
                      {h || `Columna ${i + 1}`}
                    </option>
                  ))}
                </SelectField>
              ))}
            </div>
            {missing.length > 0 && <p className="mt-4 text-lg font-bold text-late">Falta indicar: {missing.map((m) => m.label).join(', ')}.</p>}
            <button className="btn btn-primary mt-6" disabled={busy || missing.length > 0} onClick={() => void run(true)}>
              {busy && !check ? 'Revisando…' : 'Revisar el archivo'}
            </button>
          </Step>
        )}

        {check && (
          <Step n={4} title="Resultado de la revisión">
            <p className="text-xl">
              Entrarán <strong>{check.valid}</strong> de {check.total} clientes.
              {check.pending > 0 && (
                <>
                  {' '}
                  <span className="font-bold text-late">{check.pending} quedarán “por revisar” porque les falta algo.</span>
                </>
              )}
            </p>
            {check.reviews.length > 0 && (
              <ul className="panel m-0 mt-4 max-h-80 list-none overflow-auto p-0">
                {check.reviews.map((e, i) => (
                  <li key={i} className="flex flex-wrap gap-x-4 border-t border-line px-5 py-3 text-lg first:border-t-0">
                    <span className="font-bold">Fila {e.row}</span>
                    <span>{e.name}</span>
                    <span className="text-late">{e.message}</span>
                  </li>
                ))}
              </ul>
            )}
            {check.errors.length > 0 && (
              <p className="mt-4 text-ink-2">
                {check.errors.length} {check.errors.length === 1 ? 'fila vacía no entrará' : 'filas vacías no entrarán'} (filas {check.errors.map((e) => e.row).join(', ')}).
              </p>
            )}
            <button className="btn btn-primary mt-6" disabled={busy || check.valid === 0} onClick={() => void run(false)}>
              {busy ? 'Importando…' : `Importar ${check.valid} ${check.valid === 1 ? 'cliente' : 'clientes'}`}
            </button>
          </Step>
        )}

        {error && (
          <p className="text-xl font-bold text-late" role="alert">
            {error}
          </p>
        )}
      </div>
    </>
  )
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="panel p-8 max-md:p-5">
      <h2 className="mb-4 flex items-center gap-3 text-2xl">
        <span className="grid h-10 w-10 place-items-center rounded-full bg-accent text-lg font-bold text-on-accent">{n}</span>
        {title}
      </h2>
      {children}
    </section>
  )
}
