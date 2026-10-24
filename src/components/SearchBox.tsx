import { Search, X } from 'lucide-react'

/** Texto sin tildes ni mayúsculas, para que “jose” encuentre “José”. */
export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Todas las palabras buscadas deben aparecer en alguno de los textos. */
export const matches = (q: string, ...texts: Array<string | null | undefined>) => {
  const hay = norm(texts.filter(Boolean).join(' '))
  return norm(q)
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => hay.includes(w))
}

/** Buscador simple: lupa, texto y una X para limpiar. */
export default function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="searchbox">
      <Search size={17} aria-hidden />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
      {value && (
        <button type="button" onClick={() => onChange('')} aria-label="Borrar búsqueda">
          <X size={16} aria-hidden />
        </button>
      )}
    </div>
  )
}
