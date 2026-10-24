import { Fragment, useEffect } from 'react'
import { TERMS, TERMS_TITLE, TERMS_UPDATED, TERMS_VERSION, type TermsBlock } from '../lib/terms'

/** **negrita** dentro de un texto. */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split('**').map((part, i) => (i % 2 ? <b key={i}>{part}</b> : <Fragment key={i}>{part}</Fragment>))}
    </>
  )
}

/** Agrupa los `li` seguidos en una sola lista. */
function groups(blocks: TermsBlock[]) {
  const out: Array<TermsBlock | { t: 'ul'; items: string[] }> = []
  for (const b of blocks) {
    const last = out[out.length - 1]
    if (b.t === 'li') {
      if (last && last.t === 'ul') last.items.push(b.text)
      else out.push({ t: 'ul', items: [b.text] })
    } else out.push(b)
  }
  return out
}

/** Términos de Recallyah Board. Pública (sin sesión): se abre con `#/terminos`. */
export default function Terms() {
  useEffect(() => {
    const prev = document.title
    document.title = TERMS_TITLE
    return () => {
      document.title = prev
    }
  }, [])

  return (
    <main className="mx-auto max-w-2xl px-5 py-10 text-ink">
      <p className="m-0 text-sm font-bold text-ink-2">Recallyah Board</p>
      <h1 className="mb-1 mt-1 text-3xl font-extrabold leading-tight">{TERMS_TITLE}</h1>
      <p className="mb-8 mt-0 text-sm text-ink-2">
        Versión {TERMS_VERSION} · Última actualización: {TERMS_UPDATED}
      </p>
      {groups(TERMS).map((b, i) => {
        if (b.t === 'h') return <h2 key={i} className="mb-2 mt-8 text-xl font-bold">{b.text}</h2>
        if (b.t === 'ul')
          return (
            <ul key={i} className="my-2 list-disc space-y-2 pl-5 leading-relaxed">
              {b.items.map((it) => (
                <li key={it}>
                  <Rich text={it} />
                </li>
              ))}
            </ul>
          )
        return (
          <p key={i} className="my-3 leading-relaxed">
            <Rich text={b.text} />
          </p>
        )
      })}
    </main>
  )
}
