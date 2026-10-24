import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

/** Código QR como SVG en línea (nítido a cualquier tamaño y al imprimir). */
export function QrCode({ value, size = 160, label }: { value: string; size?: number; label: string }) {
  const [svg, setSvg] = useState('')
  useEffect(() => {
    let alive = true
    QRCode.toString(value, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#1b1018', light: '#ffffff' } }).then((s) => alive && setSvg(s))
    return () => {
      alive = false
    }
  }, [value])
  return <div className="qr-box" style={{ width: size, height: size }} dangerouslySetInnerHTML={{ __html: svg }} role="img" aria-label={label} />
}

const POSTER_STEPS = [
  'Escanea el código QR',
  'Descarga la app',
  'Ingresa el correo del gimnasio',
  'Plan gratis de Recallyah',
  'Disfruta',
]

/** Cartel para pegar en recepción (carta/A4 vertical). Solo se ve al imprimir. */
export function QrPoster({ gymName, branchName, value }: { gymName: string; branchName?: string | null; value: string }) {
  return (
    <div className="print-area poster-only poster">
      <span className="poster-circle poster-circle-sand" aria-hidden />
      <span className="poster-circle poster-circle-sand2" aria-hidden />
      <span className="poster-circle poster-circle-ink" aria-hidden />
      <img className="poster-gecko" src="/geckos/medalla.webp" alt="" />
      <div className="poster-body">
        <img className="poster-logo" src="/logo.png" alt="" />
        <h1 className="poster-headline" style={{ fontSize: `min(4.8rem, ${(74 / (gymName.length + 12)).toFixed(2)}rem)` }}>
          <span>Recallyah</span>
          <i>x</i>
          <em>{gymName}</em>
        </h1>
        <p className="poster-title">Tu rutina en un solo lugar</p>
        {branchName && <p className="poster-gym">{branchName}</p>}
        <div className="poster-qr">
          <QrCode value={value} size={400} label={`Código QR de ${gymName}`} />
        </div>
        <ol className="poster-steps">
          {POSTER_STEPS.map((t, i) => (
            <li key={t}>
              <b>{i + 1}</b>
              <span>{t}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
