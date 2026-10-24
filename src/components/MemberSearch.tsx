import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search } from 'lucide-react'
import * as api from '../lib/api'
import type { MemberRow } from '../lib/api'
import { StatusBadge } from './ui'

/**
 * Buscador de clientes siempre visible arriba del Inicio. Busca mientras se escribe
 * (nombre sin importar tildes, correo o teléfono) y muestra los resultados ahí
 * mismo: un toque y está en la ficha.
 */
export default function MemberSearch({ onPick }: { onPick?: (m: MemberRow) => void }) {
  const [q, setQ] = useState('')
  const [rows, setRows] = useState<MemberRow[] | null>(null)

  useEffect(() => {
    if (!q.trim()) {
      setRows(null)
      return
    }
    let alive = true
    const t = setTimeout(() => {
      api
        .members('all', q)
        .then((r) => alive && setRows(r.slice(0, 8)))
        .catch(() => alive && setRows([]))
    }, 220)
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [q])

  return (
    <div className="relative">
      <label className="relative block">
        <span className="sr-only">Buscar cliente</span>
        <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-2" size={16} aria-hidden />
        <input
          className="input !min-h-[40px] !pl-10"
          placeholder="Buscar cliente por nombre, correo o teléfono"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          type="search"
        />
      </label>
      {rows && (
        <div className="panel absolute inset-x-0 top-[46px] z-20 overflow-hidden">
          {rows.length === 0 ? (
            <p className="p-5 text-ink-2">No hay clientes con “{q}”.</p>
          ) : (
            rows.map((m) =>
              onPick ? (
                <button key={m.id} className="row-link w-full grid-cols-[1fr_auto] border-x-0 border-b-0 bg-transparent text-left font-[inherit] text-[inherit]" onClick={() => onPick(m)}>
                  <Row m={m} />
                </button>
              ) : (
                <Link key={m.id} to={`/miembros/${m.id}`} className="row-link grid-cols-[1fr_auto]">
                  <Row m={m} />
                </Link>
              ),
            )
          )}
        </div>
      )}
    </div>
  )
}

function Row({ m }: { m: MemberRow }) {
  return (
    <>
      <span className="min-w-0">
        <span className="block truncate font-bold">{m.fullName}</span>
        <span className="block truncate text-sm text-ink-2">{m.email}</span>
      </span>
      <StatusBadge status={m.status} />
    </>
  )
}
