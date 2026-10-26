import type { Role } from './api'

export interface PermissionOption {
  key: string
  label: string
  help: string
}

/** Lo que el propietario puede otorgar una por una, en palabras que se entienden sin explicación. */
export const PERMISSION_OPTIONS: PermissionOption[] = [
  { key: 'members:write', label: 'Registrar y editar clientes', help: 'Altas, cambios de plan y datos.' },
  { key: 'payments', label: 'Cobrar y ver los pagos', help: 'Marcar mensualidades como pagadas.' },
  { key: 'routines', label: 'Rutinas', help: 'Crearlas y asignarlas a los clientes.' },
  { key: 'measurements', label: 'Medidas', help: 'Tomar y consultar las medidas.' },
  { key: 'plans:write', label: 'Planes y precios', help: 'Crear y cambiar los planes.' },
  { key: 'gym:edit', label: 'Datos de los gimnasios', help: 'Cambiar dirección, horario y contacto.' },
  { key: 'staff:write', label: 'Manejar el equipo', help: 'Invitar y desactivar personal.' },
  { key: 'members:delete', label: 'Dar de baja a clientes', help: 'Quitarlos de la lista.' },
]

/** Lo que trae cada cargo antes de que el propietario lo ajuste. */
export function defaultPermissions(role: Role): string[] {
  if (role === 'MANAGER') return ['members:write', 'payments', 'routines', 'measurements', 'plans:write', 'staff:write']
  if (role === 'TRAINER') return ['routines', 'measurements']
  return PERMISSION_OPTIONS.map((p) => p.key)
}
