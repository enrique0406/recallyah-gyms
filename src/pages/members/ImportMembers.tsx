import { useEffect, useRef, useState } from 'react'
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
  { key: 'branch', label: 'Gimnasio', names: ['gimnasio', 'sede', 'sucursal'] },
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
  const colsRef = useRef<HTMLDivElement>(null)
  const resultRef = useRef<HTMLDivElement>(null)

  // Al abrirse una sección nueva, la traemos a la vista (el scroll "sigue").
  useEffect(() => {
    if (table) colsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [table])
  useEffect(() => {
    if (check) resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [check])

  /** Primer valor con dato de una columna, para mostrar un ejemplo bajo cada campo. */
  const sample = (col?: number) => {
    if (col == null || !table) return ''
    const hit = table.rows.find((r) => (r[col] ?? '').toString().trim() !== '')
    return hit ? hit[col].toString().trim() : ''
  }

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
        subtitle={sede ? `Los clientes del archivo entrarán al gimnasio ${sede.name}.` : 'Los clientes se reparten según la columna Gimnasio del archivo.'}
      />

      <div className="flex flex-col gap-8">
        <Step n={1} title="Baje la plantilla y llénela">
          <p className="mb-4 max-w-prose text-lg text-ink-2">
            Una fila por cliente. Solo el nombre y el correo son obligatorios; si falta algo más, el cliente entra igual y queda “por revisar”. Si deja vacío el “pagado hasta”, se calcula con su plan.{' '}
            {sede
              ? `La plantilla es del gimnasio ${sede.name}: trae sus planes y no lleva columna Gimnasio.`
              : 'La plantilla trae sus planes y gimnasios; la columna Gimnasio reparte a cada cliente (vacía = gimnasio principal).'}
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
          <div ref={colsRef}>
            <Step n={3} title="Diga qué columna es cada dato">
              <p className="mb-4 max-w-prose text-ink-2">
                Asignamos cada dato a una columna de su archivo. Revise que el <strong>ejemplo</strong> de abajo sea correcto; si no, cambie la columna.
              </p>
              <div className="imp-map">
                {fields.map((f) => {
                  const col = map[f.key]
                  const ex = sample(col)
                  return (
                    <div key={f.key} className={`imp-map-card ${f.required && col == null ? 'is-missing' : ''}`}>
                      <SelectField
                        label={f.label + (f.required ? ' *' : '')}
                        value={col != null ? String(col) : ''}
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
                      <p className="imp-map-ex">
                        {col == null ? (
                          f.required ? <span className="text-late">Falta elegir la columna</span> : 'Sin asignar'
                        ) : ex ? (
                          <>Ejemplo: <strong>{ex}</strong></>
                        ) : (
                          'Esa columna está vacía'
                        )}
                      </p>
                    </div>
                  )
                })}
              </div>
              {missing.length > 0 && <p className="mt-4 font-bold text-late">Falta indicar: {missing.map((m) => m.label).join(', ')}.</p>}
              <button className="btn btn-primary mt-6" disabled={busy || missing.length > 0} onClick={() => void run(true)}>
                {busy && !check ? 'Revisando…' : 'Revisar el archivo'}
              </button>
            </Step>
          </div>
        )}

        {check && (
          <div ref={resultRef}>
          <Step n={4} title="Resultado de la revisión">
            <div className="imp-result-stats">
              <div className="imp-stat">
                <strong>{check.valid}</strong>
                <span>de {check.total} entran</span>
              </div>
              {check.pending > 0 && (
                <div className="imp-stat is-review">
                  <strong>{check.pending}</strong>
                  <span>por revisar</span>
                </div>
              )}
              {check.valid - check.pending > 0 && (
                <div className="imp-stat is-ok">
                  <strong>{check.valid - check.pending}</strong>
                  <span>listos (activos)</span>
                </div>
              )}
            </div>
            {check.reviews.length > 0 && (
              <div className="mt-4">
                <p className="mb-2 text-ink-2">
                  Estos entran como <strong>“por revisar”</strong>. Complételos luego desde cada cliente; mientras tanto no cuentan como activos.
                </p>
                <div className="review-table-wrap">
                  <table className="review-table">
                    <thead>
                      <tr>
                        <th className="w-16">Fila</th>
                        <th>Cliente</th>
                        <th>Qué falta por completar</th>
                      </tr>
                    </thead>
                    <tbody>
                      {check.reviews.map((e, i) => (
                        <tr key={i}>
                          <td className="tabular-nums text-ink-2">{e.row}</td>
                          <td className="font-bold">{e.name || <span className="text-ink-3">Sin nombre</span>}</td>
                          <td className="text-late">{e.message}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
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
          </div>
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
