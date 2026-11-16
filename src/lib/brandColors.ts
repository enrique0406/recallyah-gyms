/**
 * Colores del gimnasio: son los colores del TEMA de la app (los 12 de las etiquetas, los que se ven con ✓
 * al elegir). El color elegido es el de la carpeta #gym con las rutinas de la persona en la app, así que
 * no hay color libre. Espejo de BASE_COLORS en apps/mobile/src/theme/theme.ts (y de GYM_COLORS en el backend).
 */
export const COLOR_PRESETS = [
  '#f4a6b6', // fresa
  '#f59e8e', // coral
  '#f7c293', // durazno
  '#f3d27a', // amarillo
  '#a8e0a0', // verde
  '#9fd9bf', // menta
  '#8fd9d0', // turquesa
  '#a8cdf0', // cielo
  '#93b4f0', // azul
  '#c4b3ee', // lavanda
  '#f0a6dd', // rosa
  '#cdd2dc', // gris
] as const

export const COLOR_NAMES: Record<string, string> = {
  '#f4a6b6': 'fresa',
  '#f59e8e': 'coral',
  '#f7c293': 'durazno',
  '#f3d27a': 'amarillo',
  '#a8e0a0': 'verde',
  '#9fd9bf': 'menta',
  '#8fd9d0': 'turquesa',
  '#a8cdf0': 'cielo',
  '#93b4f0': 'azul',
  '#c4b3ee': 'lavanda',
  '#f0a6dd': 'rosa',
  '#cdd2dc': 'gris',
}
