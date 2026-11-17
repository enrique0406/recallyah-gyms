/**
 * Marca de Recallyah Board, idéntica a la de la landing: el isotipo hace de "R", luego "ecall" y
 * "yah" en azul, y la etiqueta BOARD en dorado. `onDark` para fondos oscuros (portada del login).
 */
export default function BrandLogo({ onDark = false, size = 'md', hideWord = false }: { onDark?: boolean; size?: 'md' | 'lg'; hideWord?: boolean }) {
  return (
    <span className={`brand-logo brand-logo--${size}${onDark ? ' brand-logo--dark' : ''}${hideWord ? ' brand-logo--mark' : ''}`} aria-label="Recallyah Board">
      <img src="/logo-mark.webp" alt="" width={44} height={53} aria-hidden="true" />
      <span className="brand-logo-word" aria-hidden="true">
        ecall<span>yah</span>
      </span>
      <b aria-hidden="true">Board</b>
    </span>
  )
}
