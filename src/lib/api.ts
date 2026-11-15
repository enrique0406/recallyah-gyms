// Cliente del backend de Recallyah (el MISMO que usan la app y recalia-admin).
// Todas las rutas del panel van bajo /gym y llevan el header X-Gym-Id: el backend
// lo valida contra el personal del gym (GymGuard), así que es una elección, no
// una credencial.
const API_URL = ((import.meta.env.VITE_API_URL as string | undefined) ?? '/api').replace(/\/+$/, '')

export class ApiError extends Error {
  readonly status: number
  /** Cuerpo de la respuesta de error, por si trae más datos (ej.: quiénes ya tienen la rutina). */
  readonly data: unknown
  constructor(status: number, message: string, data?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
  }
}

function messageOf(data: unknown): string {
  if (data && typeof data === 'object' && 'message' in data) {
    const m = (data as { message: unknown }).message
    // Un arreglo es la validación automática del backend (class-validator):
    // mensajes técnicos en inglés con nombres de campo internos (ej.:
    // "fullName must be longer than or equal to 2 characters"). Nunca se
    // muestran tal cual; un mensaje único en cambio sí lo escribió a mano el
    // backend para la persona (ej.: "Correo inválido"), ese sí se respeta.
    if (Array.isArray(m)) return 'Revise los datos del formulario e intente de nuevo.'
    if (typeof m === 'string') return m
  }
  return 'Algo salió mal. Intente de nuevo.'
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

// Lo setea SessionProvider; así las páginas llaman api.x() sin pasar token/gym.
let auth: { token: string | null; gymId: string | null; onExpired?: () => void } = {
  token: null,
  gymId: null,
}
export function configureApi(next: typeof auth) {
  auth = next
}

async function request<T>(method: Method, path: string, body?: unknown, extraHeaders: Record<string, string> = {}): Promise<T> {
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData
  const headers: Record<string, string> = { ...(isForm ? {} : { 'Content-Type': 'application/json' }), ...extraHeaders }
  if (auth.token) headers.Authorization = `Bearer ${auth.token}`
  if (auth.gymId) headers['X-Gym-Id'] = auth.gymId
  let res: Response
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'Sin conexión. Revise el internet e intente de nuevo.')
  }
  const text = await res.text()
  const data: unknown = text ? JSON.parse(text) : null
  if (res.status === 401 && auth.token) auth.onExpired?.()
  if (!res.ok) throw new ApiError(res.status, messageOf(data), data)
  return data as T
}

const get = <T>(p: string) => request<T>('GET', p)
const post = <T>(p: string, b?: unknown) => request<T>('POST', p, b ?? {})
const put = <T>(p: string, b: unknown) => request<T>('PUT', p, b)
const patch = <T>(p: string, b: unknown) => request<T>('PATCH', p, b)
const del = <T>(p: string) => request<T>('DELETE', p)

// ── Tipos ────────────────────────────────────────────────────────────────────

export type Role = 'OWNER' | 'MANAGER' | 'TRAINER'
export type Permission =
  | 'members:read'
  | 'members:write'
  | 'members:delete'
  | 'payments'
  | 'routines'
  | 'measurements'
  | 'settings'
  | 'gym:edit'
  | 'plans:write'
  | 'staff:write'
  | 'staff:delete'
export type PayStatus = 'ok' | 'soon' | 'overdue'
export type MemberFilter = 'all' | 'ok' | 'soon' | 'overdue' | 'noroutine' | 'left' | 'review'
export type MuscleGroup = 'CHEST' | 'BACK' | 'LEGS' | 'SHOULDERS' | 'ARMS' | 'CORE' | 'CARDIO' | 'FULL_BODY'
export type RoutineLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'
export type QuestionType = 'TEXT' | 'CHOICE' | 'NUMBER'

export interface MyGym {
  id: string
  name: string
  /** Color de marca (hex): tiñe el Board y las rutinas con #gym en la app. */
  color: string | null
  role: Role
  permissions: Permission[]
}

export interface HomeSummary {
  today: string
  total: number
  ok: number
  soon: number
  overdue: number
  withoutRoutine: number
  toReview: number
  withRoutine: number
  totalAll: number
  paidThisMonth: number
  avgIncome: number
  /** Suma de lo que cuestan los planes de quienes deben o vencen. */
  toCollect: number
  /** Ingreso esperado del mes (suma de planes de clientes activos; referencia). */
  expectedIncome: number
  reminderDays: number
}

export interface RoutineRef {
  id: string
  name: string
}

export interface MemberRow {
  id: string
  fullName: string
  email: string
  phone: string | null
  /** Qué falta revisar de un cliente importado con datos incompletos. */
  reviewNotes: string | null
  dueDate: string
  leaveDate: string | null
  status: PayStatus
  active: boolean
  usesApp: boolean
  routine: RoutineRef | null
  plan: PlanRef | null
  branch: { id: string; name: string } | null
}

export interface PlanRef {
  id: string
  name: string
  price: number
  duration: PlanDuration
  kind?: PlanKind
}
export interface GroupMember {
  id: string
  fullName: string
  planName: string | null
}

export interface MemberInput {
  fullName: string
  email: string
  phone?: string | null
  idNumber?: string | null
  birthDate?: string | null
  emergencyName?: string | null
  emergencyPhone?: string | null
  branchId?: string | null
  planId?: string | null
  startDate: string
  dueDate: string
  notes?: string | null
  /** Se hace mediciones InBody (y cada cuántas semanas, objetivo y estatura). */
  inbody?: boolean
  inbodyEveryWeeks?: number | null
  goal?: string | null
  heightCm?: number | null
  /** Solo al crear: primer registro de peso, grasa y músculo. */
  firstMeasurement?: { weightKg?: number | null; bodyFatPct?: number | null; muscleMassKg?: number | null; visceralFat?: number | null }
}

export interface Payment {
  id: string
  paidAt: string
  prevDueDate: string
  newDueDate: string
  /** Colones; null en pagos anteriores a que se anotara el monto. */
  amount: number | null
  /** Efectivo, SINPE, tarjeta…: solo una etiqueta. */
  method: string | null
  by: string
}

export interface MemberDetail extends MemberInput {
  id: string
  reviewNotes: string | null
  leaveDate: string | null
  createdAt: string
  status: PayStatus
  active: boolean
  canDelete: boolean
  usesApp: boolean
  routine: RoutineRef | null
  plan: PlanRef | null
  /** Integrantes del mismo plan (pareja / familiar), sin incluirse a sí mismo. */
  group: GroupMember[]
  branch: { id: string; name: string } | null
  payments: Payment[]
}

export interface Progress {
  usesApp: boolean
  connected: boolean
  daysTrained: number | null
  routinesCompleted: number | null
}

export interface Exercise {
  id: string
  name: string
  muscleGroup: MuscleGroup
  /** Imagen o GIF de referencia. */
  mediaUrl: string | null
  /** Link de YouTube que pega el entrenador. */
  youtubeUrl?: string | null
}

export interface RoutineExercise {
  id?: string
  exerciseId: string
  name: string
  muscleGroup: MuscleGroup
  mediaUrl: string | null
  youtubeUrl?: string | null
  sets: number
  reps: number
  restSec: number
  note: string | null
}

export interface RoutineBlock {
  id?: string
  /** Enfoque del día (ej.: "Pecho y tríceps"); puede ir vacío. */
  name: string
  /** Días de la semana (0 = domingo … 6 = sábado). */
  days?: number[]
  exercises: RoutineExercise[]
}

export interface Routine {
  id: string
  name: string
  focus: MuscleGroup | null
  level: RoutineLevel | null
  /** Sede para la que sirve; null = todas. */
  branchId: string | null
  isTemplate: boolean
  updatedAt: string
  blocks: RoutineBlock[]
}

export interface RoutineSummary {
  id: string
  name: string
  focus: MuscleGroup | null
  level: RoutineLevel | null
  branchId: string | null
  days: number[]
  updatedAt: string
  blocks: number
  exercises: number
  assignedTo: number
}

export interface MemberRoutine {
  /** Id de la asignación (no de la rutina). */
  id: string
  assignedAt: string
  startDate: string | null
  assignedBy: string
  routine: Routine
}

export interface Question {
  id: string
  text: string
  type: QuestionType
  options: string[]
  order: number
}

export interface Answer {
  question: Question
  value: string
  updatedAt: string | null
}

export interface Measurement {
  id: string
  date: string
  weightKg: number | null
  bodyFatPct: number | null
  muscleMassKg: number | null
  bmi: number | null
  visceralFat: number | null
  notes: string | null
  by: string
}

export type MeasurementInput = Omit<Measurement, 'id' | 'by'>

export interface GymSettings {
  id: string
  name: string
  location: string | null
  ownerName: string | null
  ownerPhone: string | null
  managerName: string | null
  managerPhone: string | null
  phone: string | null
  email: string | null
  country: string
  currency: string
  hours: string | null
  logoUrl: string | null
  /** Color de marca (hex): tiñe el Board y las rutinas con #gym en la app. */
  color: string | null
  ownerEmail: string | null
  managerEmail: string | null
  reminderDays: number
  timezone: string
  qrToken: string
  /** Precio de la mensualidad en colones (se propone al cobrar). */
  monthlyFee: number | null
  activeMembers: number
  plan: 'S' | 'M' | 'L'
}

export type StaffStatus = 'active' | 'disabled' | 'invited' | 'expired'

export interface Staff {
  id: string
  email: string
  name: string | null
  role: Role
  branchId: string | null
  branchName: string | null
  /** Lo que puede hacer (cargo + permisos otorgados). */
  permissions: string[]
  status: StaffStatus
  isMe: boolean
}

export type PlanDuration = 'DAY' | 'MONTHLY' | 'QUARTERLY' | 'YEARLY'

export interface Branch {
  id: string
  name: string
  address: string | null
  phone: string | null
  hours: string | null
  managerName: string | null
  email: string | null
  whatsapp: string | null
  reference: string | null
  services: string[]
  schedule: unknown
  qrToken: string | null
  /** Cuándo se imprimió el cartel del QR de esta sede (null = falta). */
  qrPrintedAt: string | null
  /** Plan de Recallyah que eligió el dueño para esta sede. */
  plan: 'S' | 'M' | 'L'
  /** El plan que cubre a sus clientes de hoy. */
  suggestedPlan: 'S' | 'M' | 'L'
  isMain: boolean
  active: boolean
  members: number
}
export type BranchInput = Pick<Branch, 'name'> &
  Partial<Pick<Branch, 'address' | 'phone' | 'hours' | 'managerName' | 'email' | 'whatsapp' | 'reference' | 'services' | 'schedule' | 'active'>>

export type PlanKind = 'individual' | 'pareja' | 'familiar' | 'estudiante' | 'otro'
export interface Plan {
  id: string
  name: string
  duration: PlanDuration
  price: number
  kind: PlanKind
  /** Precio de oferta (null = sin oferta). */
  offerPrice: number | null
  /** Hasta cuándo vale la oferta (ISO, null = sin fecha límite). */
  offerUntil: string | null
  /** La oferta sigue vigente hoy. */
  offerActive: boolean
  active: boolean
  branchId: string | null
  branchName: string | null
  members: number
}
export interface PlanInput {
  name: string
  duration: PlanDuration
  price: number
  kind?: PlanKind
  offerPrice?: number | null
  offerUntil?: string | null
  branchId?: string | null
  active?: boolean
}

export interface CollectItem {
  id: string
  fullName: string
  phone: string | null
  email: string
  dueDate: string
  status: PayStatus
  planName: string | null
  amount: number | null
}
export interface Collections {
  today: string
  reminderDays: number
  overdueTotal: number
  soonTotal: number
  total: number
  items: CollectItem[]
}

export interface ImportRow {
  fullName: string
  email: string
  phone?: string | null
  idNumber?: string | null
  plan?: string | null
  branch?: string | null
  startDate?: string | null
  dueDate?: string | null
  notes?: string | null
}
export interface ImportResult {
  total: number
  valid: number
  imported: number
  pending: number
  reviews: Array<{ row: number; name: string; message: string }>
  errors: Array<{ row: number; name: string; message: string }>
}

export interface Onboarding {
  steps: Array<{ key: 'login' | 'info' | 'plans' | 'members' | 'routine' | 'qr'; done: boolean; branchId?: string }>
  done: number
  total: number
  complete: boolean
}

// ── Sesión ───────────────────────────────────────────────────────────────────

export async function login(
  email: string,
  password: string,
): Promise<{ token: string; name: string | null; email: string; mustChangePassword: boolean }> {
  try {
    // X-Auth-Mode: token → el JWT vuelve en el body (el panel vive en otro origen
    // y la cookie httpOnly no viajaría). Mismo criterio que recalia-admin.
    return await request('POST', '/auth/login', { email, password }, { 'X-Auth-Mode': 'token' })
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) throw new ApiError(401, 'El correo o la contraseña no coinciden.')
    throw e
  }
}

export async function register(email: string, password: string): Promise<{ token: string; name: string | null; email: string }> {
  try {
    return await request('POST', '/auth/register', { email, password }, { 'X-Auth-Mode': 'token' })
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) throw new ApiError(409, 'Ya existe una cuenta con ese correo. Entre con ella.')
    throw e
  }
}

/** Primer login con la contraseña que inventó Recallyah: la cambia por la propia. */
export const changePassword = (currentPassword: string, newPassword: string) =>
  request<{ ok: true; token?: string }>('POST', '/auth/change-password', { currentPassword, newPassword }, { 'X-Auth-Mode': 'token' })

export const createFirstGym = (body: { name?: string; country?: string; currency?: string } = {}) => post<{ id: string; name: string }>('/gym/me/gyms', body)

export interface InvitePreview {
  gymName: string
  email: string
  name: string | null
  role: Role
  hasAccount: boolean
}
export const forgotPassword = (email: string) => post<{ ok?: boolean }>('/auth/forgot-password', { email })
export const invitePreview = (token: string) => get<InvitePreview>(`/gym-invites/${encodeURIComponent(token)}`)
export const acceptInvite = (token: string, b: { password?: string; name?: string }) =>
  post<{ email: string; gymName: string; createdAccount: boolean }>(`/gym-invites/${encodeURIComponent(token)}/accept`, b)

export const myGyms = () => get<MyGym[]>('/gym/me/gyms')

// ── Clientes y pagos ───────────────────────────────────────────────────────────

export const home = (branchId?: string | null) => get<HomeSummary>(`/gym/home${branchId ? `?branchId=${encodeURIComponent(branchId)}` : ''}`)
export function members(filter: MemberFilter = 'all', q = '', branchId?: string | null) {
  const qs = new URLSearchParams({ filter })
  if (q.trim()) qs.set('q', q.trim())
  if (branchId) qs.set('branchId', branchId)
  return get<MemberRow[]>(`/gym/members?${qs}`)
}
export const member = (id: string) => get<MemberDetail>(`/gym/members/${id}`)
export const memberProgress = (id: string) => get<Progress>(`/gym/members/${id}/progress`)
export const createMember = (m: MemberInput) => post<{ id: string }>('/gym/members', m)
export const updateMember = (id: string, m: MemberInput) => put<{ ok: true }>(`/gym/members/${id}`, m)
export const markPaid = (id: string, password: string, amount?: number | null, method?: string | null) =>
  post<{ paymentId: string; dueDate: string; status: PayStatus }>(`/gym/members/${id}/pay`, { password, ...(amount != null && { amount }), ...(method && { method }) })
export const undoPayment = (paymentId: string) => post<{ dueDate: string }>(`/gym/payments/${paymentId}/undo`)
export const confirmMember = (id: string) => post<{ ok: true }>(`/gym/members/${id}/confirm`)
export const scheduleLeave = (id: string) => post<{ leaveDate: string }>(`/gym/members/${id}/leave`)
export const cancelLeave = (id: string) => del<{ ok: true }>(`/gym/members/${id}/leave`)
export const deleteMember = (id: string) => del<{ ok: true }>(`/gym/members/${id}`)
export const restoreMember = (id: string) => post<{ ok: true }>(`/gym/members/${id}/restore`)
export const linkGroupMember = (id: string, memberId: string) => post<{ ok: true }>(`/gym/members/${id}/group`, { memberId })
export const unlinkGroupMember = (id: string, memberId: string) => del<{ ok: true }>(`/gym/members/${id}/group/${memberId}`)

// ── Ejercicios y rutinas ─────────────────────────────────────────────────────

export const exercises = () => get<Exercise[]>('/gym/exercises')
export const createExercise = (e: Omit<Exercise, 'id'>) => post<Exercise>('/gym/exercises', e)
export const updateExercise = (id: string, e: Omit<Exercise, 'id'>) => put<Exercise>(`/gym/exercises/${id}`, e)
export const importExercises = (rows: Array<{ name: string; muscleGroup: MuscleGroup; mediaUrl?: string | null }>) =>
  post<{ created: number; skipped: number }>('/gym/exercises/import', { rows })
export function uploadExerciseImage(file: File) {
  const f = new FormData()
  f.append('file', file)
  return request<{ url: string }>('POST', '/gym/exercises/upload', f)
}
export const seedBaseLibrary = () => post<{ created: number; skipped: number }>('/gym/exercises/seed-base')
export const deleteExercise = (id: string) => del<{ ok: true }>(`/gym/exercises/${id}`)
export const restoreExercise = (id: string) => post<{ ok: true }>(`/gym/exercises/${id}/restore`)

export const routines = (branchId?: string | null) => get<RoutineSummary[]>(`/gym/routines${branchId ? `?branchId=${encodeURIComponent(branchId)}` : ''}`)
export const routine = (id: string) => get<Routine>(`/gym/routines/${id}`)

type RoutineSave = { name: string; blocks: RoutineBlock[]; branchId?: string | null; focus?: MuscleGroup | null; level?: RoutineLevel | null }

function routineBody(r: RoutineSave) {
  return {
    name: r.name,
    ...(r.focus && r.level && { focus: r.focus, level: r.level }),
    ...(r.branchId !== undefined && { branchId: r.branchId }),
    blocks: r.blocks.map((b) => ({
      name: b.name,
      days: b.days ?? [],
      exercises: b.exercises.map((e) => ({
        exerciseId: e.exerciseId,
        sets: e.sets,
        reps: e.reps,
        restSec: e.restSec,
        note: e.note || null,
      })),
    })),
  }
}
export const createRoutine = (r: RoutineSave) =>
  post<{ id: string }>('/gym/routines', routineBody(r))
export const saveRoutine = (id: string, r: RoutineSave) =>
  put<{ id: string }>(`/gym/routines/${id}`, routineBody(r))
export const duplicateRoutine = (id: string) => post<{ id: string }>(`/gym/routines/${id}/duplicate`)
export const archiveRoutine = (id: string) => del<{ ok: true }>(`/gym/routines/${id}`)
export const restoreRoutine = (id: string) => post<{ ok: true }>(`/gym/routines/${id}/restore`)
export const assignRoutine = (id: string, memberIds: string[], opts: { startDate?: string; confirmDuplicates?: boolean } = {}) =>
  post<{ assigned: number }>(`/gym/routines/${id}/assign`, { memberIds, ...opts })
export const memberRoutines = (memberId: string) => get<MemberRoutine[]>(`/gym/members/${memberId}/routine`)
export const unassignRoutine = (memberId: string, assignmentId?: string) =>
  del<{ ok: true }>(`/gym/members/${memberId}/routine${assignmentId ? `?assignmentId=${assignmentId}` : ''}`)

// ── Cuestionario y medidas ───────────────────────────────────────────────────

export const questions = () => get<Question[]>('/gym/questions')
export const createQuestion = (q: Omit<Question, 'id' | 'order'>) => post<Question>('/gym/questions', q)
export const updateQuestion = (id: string, q: Omit<Question, 'id' | 'order'>) => put<Question>(`/gym/questions/${id}`, q)
export const archiveQuestion = (id: string) => del<{ ok: true }>(`/gym/questions/${id}`)
export const restoreQuestion = (id: string) => post<{ ok: true }>(`/gym/questions/${id}/restore`)
export const answers = (memberId: string) => get<Answer[]>(`/gym/members/${memberId}/answers`)
export const saveAnswers = (memberId: string, a: Array<{ questionId: string; value: string }>) =>
  put<{ ok: true }>(`/gym/members/${memberId}/answers`, { answers: a })
export const measurements = (memberId: string) => get<Measurement[]>(`/gym/members/${memberId}/measurements`)
export const addMeasurement = (memberId: string, m: MeasurementInput) =>
  post<Measurement>(`/gym/members/${memberId}/measurements`, m)
export const deleteMeasurement = (id: string) => del<{ ok: true }>(`/gym/measurements/${id}`)
export const restoreMeasurement = (id: string) => post<{ ok: true }>(`/gym/measurements/${id}/restore`)

// ── Mi gimnasio ──────────────────────────────────────────────────────────────

export const settings = () => get<GymSettings>('/gym/settings')
export interface HistoryEvent {
  id: string
  createdAt: string
  source: 'admin' | 'board'
  actorEmail: string
  action: string
  summary: string
  /** Si este hecho todavía se puede deshacer (p. ej. un cliente eliminado que sigue eliminado). */
  restore?: { kind: string; id: string }
}
export const audit = () => get<HistoryEvent[]>('/gym/audit')
export const updateSettings = (
  s: Pick<GymSettings, 'name' | 'location' | 'ownerName' | 'ownerPhone' | 'managerName' | 'managerPhone' | 'phone' | 'email' | 'country' | 'currency' | 'timezone' | 'hours' | 'logoUrl' | 'color' | 'ownerEmail' | 'managerEmail'>,
) =>
  put<{ ok: true }>('/gym/settings', s)
export const memberEmails = () => get<Array<{ fullName: string; email: string }>>('/gym/member-emails')
export const staff = () => get<Staff[]>('/gym/staff')
export const inviteStaff = (s: { email: string; name?: string | null; role: Role; branchId?: string | null; permissions?: string[] | null }) =>
  post<{ id: string; inviteUrl?: string }>('/gym/invites', s)
export interface AccessResult {
  email: string
  name: string | null
  gymName: string
  /** Contraseña generada. null si esa persona ya tenía cuenta de Recallyah. */
  password: string | null
  existingAccount: boolean
}
export const createAccess = (s: { email: string; name?: string | null; role: Role; branchId?: string | null; permissions?: string[] | null; confirmExtra?: boolean }) =>
  post<AccessResult>('/gym/invites/access', s)
export const setStaffPermissions = (id: string, permissions: string[]) => put<{ ok: true }>(`/gym/staff/${id}/permissions`, { permissions })
export const resendInvite = (id: string) => post<{ id: string; inviteUrl?: string }>(`/gym/invites/${id}/resend`)
export const revokeInvite = (id: string) => del<{ ok: true }>(`/gym/invites/${id}`)
export const reactivateStaff = (id: string) => post<{ ok: true }>(`/gym/staff/${id}/reactivate`)
export const addStaff = (s: { email: string; name?: string | null; role: Role }) => post<{ id: string }>('/gym/staff', s)

export interface StaffCapacity {
  managers: { used: number; cap: number | null }
  trainers: { used: number; cap: number | null }
  extraManagers: number
  extraTrainers: number
  extraCount: number
  extraFeePerPerson: number
  extraFee: number
}
export interface GymBilling {
  currency: string
  branches: Array<{ id: string; name: string; plan: string; planName: string; price: number }>
  planTotal: number
  capacity: StaffCapacity
  total: number
}
export const billing = () => get<GymBilling>('/gym/billing')

export const setBranchPlan = (id: string, plan: 'S' | 'M' | 'L') => put<{ ok: true }>(`/gym/branches/${id}/plan`, { plan })
export const branches = () => get<Branch[]>('/gym/branches')
export const createBranch = (b: BranchInput) => post<{ id: string }>('/gym/branches', b)
export const updateBranch = (id: string, b: BranchInput) => put<{ ok: true }>(`/gym/branches/${id}`, b)

export const plans = () => get<Plan[]>('/gym/plans')
export const createPlan = (p: PlanInput) => post<{ id: string }>('/gym/plans', p)
export const updatePlan = (id: string, p: PlanInput) => put<{ ok: true }>(`/gym/plans/${id}`, p)
export const removePlan = (id: string) => del<{ ok: true; deactivated: boolean }>(`/gym/plans/${id}`)

export const collections = (branchId?: string | null) =>
  get<Collections>(`/gym/members/collections${branchId ? `?branchId=${encodeURIComponent(branchId)}` : ''}`)
export const importMembers = (rows: ImportRow[], dryRun: boolean, branchId?: string | null) =>
  post<ImportResult>('/gym/members/import', { rows, dryRun, ...(branchId && { branchId }) })
export const onboarding = (branchId?: string | null) =>
  get<Onboarding>(`/gym/onboarding${branchId ? `?branchId=${encodeURIComponent(branchId)}` : ''}`)
export const qrPrinted = (branchId: string) => post<{ ok: true }>('/gym/qr/printed', { branchId })
export const saveConfig = (reminderDays: number) => put<{ ok: true }>('/gym/settings/config', { reminderDays })
export const changeStaffRole = (id: string, role: Role) => patch<{ ok: true }>(`/gym/staff/${id}`, { role })
export const removeStaff = (id: string) => del<{ ok: true }>(`/gym/staff/${id}`)

// ── Solicitudes de mejora (Perfil → Solicitudes) ───────────────────────────
export type ImprovementCategory = 'clientes' | 'rutinas' | 'clases' | 'cobros' | 'app' | 'otro'
export interface Improvement {
  id: string
  category: ImprovementCategory
  message: string
  status: 'open' | 'read' | 'done'
  createdAt: string
}
export const improvements = () => get<Improvement[]>('/gym/improvements')
export const sendImprovement = (category: ImprovementCategory, message: string) =>
  post<{ id: string }>('/gym/improvements', { category, message })

// ── Solicitudes de la app (QR escaneado por alguien que no está en la lista) ──

export type JoinStatus = 'pending' | 'approved' | 'rejected'
export interface JoinRequest {
  id: string
  email: string
  name: string | null
  objetivo: string | null
  rutinas: boolean
  status: JoinStatus
  createdAt: string
  decidedAt: string | null
}
export interface RoutinePending {
  memberId: string
  fullName: string
  email: string | null
  since: string
}
export interface JoinSummary {
  pending: number
  approved: number
  rejected: number
  routines: number
}
export const joinRequests = (status: JoinStatus = 'pending') => get<JoinRequest[]>(`/gym/requests?status=${status}`)
export const joinSummary = () => get<JoinSummary>('/gym/requests/summary')
export const routinesPending = () => get<RoutinePending[]>('/gym/requests/routines-pending')
export const approveJoin = (id: string, memberId?: string) => post<{ ok: true }>(`/gym/requests/${id}/approve`, memberId ? { memberId } : undefined)
export const rejectJoin = (id: string) => post<{ ok: true }>(`/gym/requests/${id}/reject`)

// ── Clases publicadas a la app (Oscar, 17 oct) ───────────────────────────────

export type FieldMode = 'off' | 'optional' | 'required'
export interface CustomField {
  id: string
  label: string
  mode: 'optional' | 'required'
}
export interface ClassFields {
  cedula: FieldMode
  telefono: FieldMode
  nivel: FieldMode
  nota: FieldMode
  acompanante: boolean
  custom: CustomField[]
}
export type ClassStatus = 'draft' | 'published' | 'cancelled'
export interface GymClassRow {
  id: string
  /** Sede de la clase; null = todas. */
  branchId: string | null
  /** Rutina (plantilla) que se trabaja en la clase. */
  routineId: string | null
  title: string
  description: string | null
  instructor: string | null
  location: string | null
  startsAt: string
  durationMin: number
  capacity: number | null
  audience: 'all' | 'selected'
  status: ClassStatus
  publishedAt: string | null
  going: number
  declined: number
  seats: number
  pending: number
  recipients: number
}
export interface GymClassDetail extends GymClassRow {
  memberIds: string[]
  fields: ClassFields
}
export interface AudienceMember {
  id: string
  fullName: string
  email: string
  phone: string | null
  hasApp: boolean
}
export interface ClassInput {
  title: string
  branchId?: string | null
  routineId?: string | null
  description?: string | null
  instructor?: string | null
  location?: string | null
  startsAt: string
  durationMin: number
  capacity?: number | null
  audience: 'all' | 'selected'
  memberIds?: string[]
  fields?: ClassFields
  publish?: boolean
}
export interface ClassResponseRow {
  memberId: string
  name: string
  email: string
  memberPhone: string | null
  hasApp: boolean
  status: 'going' | 'declined' | 'pending'
  answers: { cedula?: string; telefono?: string; nivel?: string; nota?: string; custom?: Record<string, string> }
  companion: boolean
  respondedAt: string | null
}
export const classConfig = () => get<ClassFields>('/gym/classes/config')
export const saveClassConfig = (fields: ClassFields) => put<ClassFields>('/gym/classes/config', { fields })
export const classAudience = () => get<AudienceMember[]>('/gym/classes/audience')
export const gymClasses = (scope: 'upcoming' | 'past', branchId?: string | null) =>
  get<GymClassRow[]>(`/gym/classes?scope=${scope}${branchId ? `&branchId=${encodeURIComponent(branchId)}` : ''}`)
/** Clases entre dos fechas (para el calendario). */
export const gymClassesRange = (from: string, to: string, branchId?: string | null) =>
  get<GymClassRow[]>(`/gym/classes?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}${branchId ? `&branchId=${encodeURIComponent(branchId)}` : ''}`)
export const gymClass = (id: string) => get<GymClassDetail>(`/gym/classes/${id}`)
export const createClass = (b: ClassInput) => post<{ id: string }>('/gym/classes', b)
export const updateClass = (id: string, b: ClassInput) => patch<{ ok: true }>(`/gym/classes/${id}`, b)
export const publishClass = (id: string) => post<{ ok: true }>(`/gym/classes/${id}/publish`)
export const cancelClass = (id: string) => post<{ ok: true }>(`/gym/classes/${id}/cancel`)
export const remindClass = (id: string) => post<{ sent: number }>(`/gym/classes/${id}/remind`)
export const deleteClass = (id: string) => del<{ ok: true }>(`/gym/classes/${id}`)
export const classResponses = (id: string, status: 'going' | 'declined' | 'pending') =>
  get<{ fields: ClassFields; rows: ClassResponseRow[] }>(`/gym/classes/${id}/responses?status=${status}`)

// ── Estadística InBody ───────────────────────────────────────────────────────

export interface InbodyRow {
  id: string
  fullName: string
  branch: { id: string; name: string } | null
  goal: string | null
  everyWeeks: number
  count: number
  last: { date: string; weightKg: number | null; bodyFatPct: number | null; muscleMassKg: number | null } | null
  nextDate: string
  /** never = todavía sin medición; due = ya le toca; ok = al día. */
  status: 'never' | 'due' | 'ok'
  fatChange: number | null
  muscleChange: number | null
  weightChange: number | null
}
export interface InbodyOverview {
  summary: {
    total: number
    ok: number
    due: number
    never: number
    tracked: number
    avgFatChange: number | null
    avgMuscleChange: number | null
    avgWeightChange: number | null
    improved: number
  }
  rows: InbodyRow[]
}
export const inbodyOverview = (branchId?: string | null) => get<InbodyOverview>(`/gym/inbody${branchId ? `?branchId=${encodeURIComponent(branchId)}` : ''}`)
