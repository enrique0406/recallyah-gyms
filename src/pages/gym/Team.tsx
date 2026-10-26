import { useState } from 'react'
import type { FormEvent } from 'react'
import { Copy, MailPlus, RotateCw, Send, ShieldCheck, UserCheck, UserX, X } from 'lucide-react'
import * as api from '../../lib/api'
import type { Role, Staff, StaffStatus } from '../../lib/api'
import { useSession } from '../../data/session'
import { useToast } from '../../components/toast'
import { Confirm, ErrorBox, Loading, Modal, SelectField, TextField, useLoad } from '../../components/ui'
import { ROLE_HELP, ROLE_LABEL } from '../../lib/format'
import { defaultPermissions } from '../../lib/permissions'
import PermissionPicker from '../../components/PermissionPicker'
import SearchBox, { matches } from '../../components/SearchBox'

const STATUS: Record<StaffStatus, { label: string; cls: string }> = {
  active: { label: 'Activo', cls: 'status-ok' },
  invited: { label: 'Invitado', cls: 'status-soon' },
  expired: { label: 'Invitación vencida', cls: 'status-overdue' },
  disabled: { label: 'Desactivado', cls: 'status-overdue' },
}

/** Equipo del gimnasio: invitar por correo, cambiar el cargo, desactivar (nunca se elimina). */
export default function Team({ branchId, branchName }: { branchId?: string; branchName?: string } = {}) {
  const { gym } = useSession()
  const toast = useToast()
  const all = useLoad(api.staff, [])
  const { error, loading, reload } = all
  // En una sede: solo quienes están asignados a ella; los que ven todas las sedes se nombran aparte.
  const [q, setQ] = useState('')
  const [roleFilter, setRoleFilter] = useState<'all' | Role>('all')
  const scoped = branchId ? all.data?.filter((s) => s.branchId === branchId) : all.data
  const data = scoped?.filter((s) => (roleFilter === 'all' || s.role === roleFilter) && matches(q, s.name, s.email, s.branchName))
  const everywhere = branchId ? (all.data ?? []).filter((s) => !s.branchId && s.status === 'active') : []
  const sedes = useLoad(api.branches, []).data ?? []
  // Equipo general: una sección por sede con su personal; el dueño (sin sede) va primero.
  const groups = (() => {
    const rows = data ?? []
    const out: Array<{ key: string; title: string; rows: Staff[] }> = []
    const all = rows.filter((s) => !s.branchId)
    if (all.length) out.push({ key: 'all', title: 'Todos los gimnasios', rows: all })
    for (const b of sedes) {
      const mine = rows.filter((s) => s.branchId === b.id)
      if (mine.length) out.push({ key: b.id, title: b.name, rows: mine })
    }
    return out
  })()
  const [inviting, setInviting] = useState(false)
  const [off, setOff] = useState<Staff | null>(null)
  const [perms, setPerms] = useState<Staff | null>(null)
  const [access, setAccess] = useState<api.AccessResult | null>(null)
  const isOwner = gym?.role === 'OWNER'
  // El encargado solo maneja entrenadores; el dueño, a todos.
  const canTouch = (s: Staff) => !s.isMe && (isOwner || s.role === 'TRAINER')
  const roleOptions: Role[] = isOwner ? ['OWNER', 'MANAGER', 'TRAINER'] : ['TRAINER']

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      const r = (await fn()) as { inviteUrl?: string } | undefined
      toast.show(r?.inviteUrl ? `${ok} Enlace (solo pruebas): ${r.inviteUrl}` : ok, r?.inviteUrl ? { ms: 30_000 } : undefined)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo.')
    }
    reload()
  }

  const list = (rows: Staff[]) => (
          <ul className="panel m-0 list-none overflow-hidden p-0">
            {rows.map((s) => {
              const st = STATUS[s.status]
              const pending = s.status === 'invited' || s.status === 'expired'
              return (
                <li key={`${s.status}-${s.id}`} className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-line px-6 py-5 first:border-t-0">
                  <span className="min-w-0 flex-1 basis-60">
                    <span className="block truncate text-base font-bold">
                      {s.name || s.email}
                      {s.isMe && <span className="font-normal text-ink-2"> (usted)</span>}
                    </span>
                    {s.name && <span className="block truncate text-ink-2">{s.email}</span>}
                  </span>
                  <span className="min-w-[110px] font-semibold">{ROLE_LABEL[s.role]}</span>
                    <span className={`status ${st.cls}`}>{st.label}</span>
                  <span className="flex gap-2">
                    {s.status === 'active' && canTouch(s) && (
                      <>
                        <label>
                          <span className="sr-only">Cargo de {s.name || s.email}</span>
                          <select
                            className="input !min-h-[44px] !w-auto"
                            value={s.role}
                            onChange={(e) => run(() => api.changeStaffRole(s.id, e.target.value as Role), `Ahora es ${ROLE_LABEL[e.target.value as Role].toLowerCase()}.`)}
                          >
                            {(isOwner ? ['OWNER', 'MANAGER', 'TRAINER'] : ['TRAINER']).map((r) => (
                              <option key={r} value={r}>
                                {ROLE_LABEL[r as Role]}
                              </option>
                            ))}
                          </select>
                        </label>
                        {s.role !== 'OWNER' && (
                          <button className="btn" onClick={() => setPerms(s)}>
                            <ShieldCheck size={18} aria-hidden />
                            Permisos
                          </button>
                        )}
                        <button className="btn" onClick={() => setOff(s)}>
                          <UserX size={18} aria-hidden />
                          Desactivar
                        </button>
                      </>
                    )}
                    {s.status === 'disabled' && (isOwner || s.role === 'TRAINER') && (
                      <button className="btn" onClick={() => run(() => api.reactivateStaff(s.id), 'Volvió a tener acceso.')}>
                        <UserCheck size={18} aria-hidden />
                        Reactivar
                      </button>
                    )}
                    {pending && (isOwner || s.role === 'TRAINER') && (
                      <>
                        <button className="btn" onClick={() => run(() => api.resendInvite(s.id), 'Invitación reenviada.')}>
                          <RotateCw size={18} aria-hidden />
                          Reenviar
                        </button>
                        <button className="btn" onClick={() => run(() => api.revokeInvite(s.id), 'Invitación cancelada.')}>
                          <X size={18} aria-hidden />
                          Cancelar
                        </button>
                      </>
                    )}
                  </span>
                </li>
              )
            })}
          </ul>
  )

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <h2>{branchName ? `Equipo de ${branchName}` : 'Equipo'}</h2>
        <button className="btn btn-primary " onClick={() => setInviting(true)}>
          <MailPlus size={20} aria-hidden />
          Agregar personal
        </button>
      </div>
      {scoped && scoped.length > 4 && (
        <div className="filter-bar">
          <SearchBox value={q} onChange={setQ} placeholder="Buscar por nombre o correo" />
          <div className="filter-chips" role="group" aria-label="Filtrar por cargo">
            {([['all', 'Todos'], ['MANAGER', 'Encargados'], ['TRAINER', 'Entrenadores']] as Array<['all' | Role, string]>).map(([v, l]) => (
              <button key={v} type="button" aria-pressed={roleFilter === v} onClick={() => setRoleFilter(v)}>
                {l}
              </button>
            ))}
          </div>
        </div>
      )}
      {loading && !data && <Loading />}
      {error && <ErrorBox text={error} onRetry={reload} />}
      {scoped && scoped.length === 0 && (
        <p className="panel m-0 p-5 text-ink-2">Este gimnasio aún no tiene personal asignado. Presione “Agregar personal” para sumar a su primer integrante.</p>
      )}
      {scoped && scoped.length > 0 && data && data.length === 0 && <p className="panel m-0 p-5 text-ink-2">Nadie coincide con la búsqueda.</p>}
      {data && data.length > 0 && (branchId ? list(data) : groups.map((g) => (
        <div key={g.key} className="team-group">
          <h3 className="team-group-title">
            {g.title}
            <span>{g.rows.length} {g.rows.length === 1 ? 'persona' : 'personas'}</span>
          </h3>
          {list(g.rows)}
        </div>
      )))}
      {everywhere.length > 0 && (
        <p className="mt-4 max-w-prose text-ink-2">
          Con acceso a todos los gimnasios: {everywhere.map((s) => s.name || s.email).join(', ')}.
        </p>
      )}
      <p className="mt-4 max-w-prose text-ink-2">
        {(['OWNER', 'MANAGER', 'TRAINER'] as Role[]).map((r) => `${ROLE_LABEL[r]}: ${ROLE_HELP[r].toLowerCase()}.`).join(' ')} Nadie se elimina: se desactiva y se puede reactivar.
      </p>

      {inviting && (
        <InviteForm
          roles={roleOptions}
          fixedBranch={branchId}
          fixedBranchName={branchName}
          onClose={() => setInviting(false)}
          onCreated={(r) => {
            setInviting(false)
            setAccess(r)
            reload()
          }}
        />
      )}
      {access && <AccessDialog access={access} onClose={() => setAccess(null)} />}
      {perms && (
        <PermissionsDialog
          staff={perms}
          onClose={() => setPerms(null)}
          onSaved={() => {
            setPerms(null)
            toast.show('Permisos guardados.')
            reload()
          }}
        />
      )}
      {off && (
        <Confirm
          title={`¿Desactivar a ${off.name || off.email}?`}
          confirmLabel="Desactivar"
          danger
          onClose={() => setOff(null)}
          onConfirm={async () => {
            await api.removeStaff(off.id)
            toast.show('Ya no puede entrar al panel. Puede reactivarlo cuando quiera.')
            reload()
          }}
        >
          Ya no podrá entrar al panel de este gimnasio. Sus datos se conservan.
        </Confirm>
      )}
    </section>
  )
}

const INVITE_STEPS = ['Persona', 'Cargo', 'Permisos'] as const

const ROLE_CARD: Record<Role, { title: string; text: string }> = {
  OWNER: { title: 'Dueño', text: 'Tiene el control total de todos los gimnasios.' },
  MANAGER: { title: 'Encargado', text: 'Administra el día a día del gimnasio: clientes, cobros y rutinas.' },
  TRAINER: { title: 'Entrenador', text: 'Atiende a los clientes con sus rutinas y medidas.' },
}

/** Invitación en tres pasos cortos: a quién, con qué cargo y qué podrá hacer. */
function InviteForm({ roles, fixedBranch, fixedBranchName, onClose, onCreated }: { roles: Role[]; fixedBranch?: string; fixedBranchName?: string; onClose: () => void; onCreated: (r: api.AccessResult) => void }) {
  const branches = useLoad(api.branches, []).data?.filter((b) => b.active) ?? []
  const [step, setStep] = useState(0)
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [role, setRole] = useState<Role>(roles.includes('MANAGER') ? 'MANAGER' : roles[0])
  const [branchId, setBranchId] = useState(fixedBranch ?? '')
  const [permissions, setPermissions] = useState<string[]>(defaultPermissions(roles.includes('MANAGER') ? 'MANAGER' : roles[0]))
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [extraWarning, setExtraWarning] = useState<{ message: string; fee: number; currency: string } | null>(null)
  const last = step === INVITE_STEPS.length - 1
  const sede = fixedBranch ? fixedBranchName : branches.find((b) => b.id === (branchId || branches[0]?.id))?.name

  const pickRole = (r: Role) => {
    setRole(r)
    setPermissions(defaultPermissions(r))
  }

  const doSubmit = async (confirmExtra: boolean) => {
    setBusy(true)
    setError(null)
    try {
      const r = await api.createAccess({
        email: email.trim(),
        name: name.trim() || null,
        role,
        branchId: role === 'OWNER' ? null : branchId || branches[0]?.id || null,
        permissions: role === 'OWNER' ? null : permissions,
        confirmExtra,
      })
      onCreated(r)
    } catch (err) {
      const d = err instanceof api.ApiError ? (err.data as { code?: string; fee?: number; currency?: string } | null) : null
      if (d?.code === 'extra-staff') {
        setExtraWarning({ message: err instanceof Error ? err.message : '', fee: d.fee ?? 0, currency: d.currency ?? 'CRC' })
        setBusy(false)
        return
      }
      setError(err instanceof Error ? err.message : 'No se pudo invitar.')
      setBusy(false)
    }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!last) return setStep(step + 1)
    await doSubmit(false)
  }

  if (extraWarning)
    return (
      <Modal title="Esto cuesta extra" onClose={onClose}>
        <p className="mb-3 font-bold">{extraWarning.message}</p>
        {error && <p className="mb-3 font-bold text-late">{error}</p>}
        <div className="flex flex-wrap justify-end gap-3">
          <button className="btn" onClick={() => setExtraWarning(null)} disabled={busy}>
            Volver
          </button>
          <button className="btn btn-primary" onClick={() => void doSubmit(true)} disabled={busy}>
            {busy ? 'Creando…' : 'Agregar y cobrar extra'}
          </button>
        </div>
      </Modal>
    )

  return (
    <Modal title="Agregar al equipo" onClose={onClose} wide>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <ol className="wiz-steps" aria-label="Pasos">
          {INVITE_STEPS.map((s, i) => (
            <li key={s} className={i === step ? 'is-now' : i < step ? 'is-done' : ''} aria-current={i === step ? 'step' : undefined}>
              <span>{i + 1}</span>
              {s}
            </li>
          ))}
        </ol>

        {step === 0 && (
          <>
            <p className="wiz-ask">¿A quién desea dar acceso?</p>
            <TextField label="Nombre completo" required value={name} onChange={(e) => setName(e.target.value)} autoFocus />
            <TextField label="Correo electrónico" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} hint="Con este correo entrará al panel." />
            {fixedBranch ? (
              <p className="invite-note">
                Tendrá acceso únicamente a <strong>{fixedBranchName}</strong>.
              </p>
            ) : (
              branches.length > 1 && (
                <SelectField label="Gimnasio" value={branchId || branches[0].id} onChange={(e) => setBranchId(e.target.value)} hint="Tendrá acceso únicamente a este gimnasio.">
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </SelectField>
              )
            )}
          </>
        )}

        {step === 1 && (
          <>
            <p className="wiz-ask">¿Qué cargo tendrá{name.trim() ? ` ${name.trim().split(' ')[0]}` : ''}?</p>
            <div className="role-cards" role="radiogroup" aria-label="Cargo">
              {roles.map((r) => (
                <button key={r} type="button" role="radio" aria-checked={role === r} className="role-card" onClick={() => pickRole(r)}>
                  <b>{ROLE_CARD[r].title}</b>
                  <span>{ROLE_CARD[r].text}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <p className="wiz-ask">¿Qué podrá hacer?</p>
            {role === 'OWNER' ? (
              <p className="invite-note">Un dueño tiene todos los permisos.</p>
            ) : (
              <PermissionPicker value={permissions} onChange={setPermissions} />
            )}
            <p className="invite-note">
              Dará acceso a <strong>{name.trim() || email}</strong> como <strong>{ROLE_LABEL[role].toLowerCase()}</strong>
              {role !== 'OWNER' && sede ? (
                <>
                  {' '}
                  de <strong>{sede}</strong>
                </>
              ) : null}
              .
            </p>
          </>
        )}

        {error && <p className="font-bold text-late">{error}</p>}
        <div className="flex justify-between gap-3">
          <button type="button" className="btn" onClick={step === 0 ? onClose : () => setStep(step - 1)} disabled={busy}>
            {step === 0 ? 'Cancelar' : 'Atrás'}
          </button>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Creando…' : last ? 'Crear acceso' : 'Continuar'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function PermissionsDialog({ staff, onClose, onSaved }: { staff: Staff; onClose: () => void; onSaved: () => void }) {
  const [value, setValue] = useState(staff.permissions.filter((p) => defaultPermissions('OWNER').includes(p)))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async () => {
    setBusy(true)
    setError(null)
    try {
      await api.setStaffPermissions(staff.id, value)
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar.')
      setBusy(false)
    }
  }

  return (
    <Modal title={`Permisos de ${staff.name || staff.email}`} onClose={onClose} wide>
      <div className="flex flex-col gap-4">
        <PermissionPicker value={value} onChange={setValue} />
        {error && <p className="font-bold text-late">{error}</p>}
        <div className="flex justify-end gap-3">
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button type="button" className="btn btn-primary" onClick={save} disabled={busy}>
            {busy ? 'Guardando…' : 'Guardar permisos'}
          </button>
        </div>
      </div>
    </Modal>
  )
}

/** Acceso listo: la persona entra con su correo y esta contraseña; el dueño se la manda con un clic. */
function AccessDialog({ access, onClose }: { access: api.AccessResult; onClose: () => void }) {
  const toast = useToast()
  const url = window.location.origin
  const first = (access.name ?? '').split(' ')[0]
  const message = access.password
    ? `Hola${first ? ` ${first}` : ''}, ya tiene acceso al panel de ${access.gymName} en Recallyah Board.\n\nEntre en: ${url}\nCorreo: ${access.email}\nContraseña: ${access.password}\n\nLe recomendamos guardar este mensaje.`
    : `Hola${first ? ` ${first}` : ''}, ya tiene acceso al panel de ${access.gymName} en Recallyah Board.\n\nEntre en: ${url}\nCon su correo ${access.email} y la contraseña de su cuenta de Recallyah.`

  const copy = async (text: string, ok: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast.show(ok)
    } catch {
      toast.error('No se pudo copiar. Selecciónela y cópiela a mano.')
    }
  }

  return (
    <Modal title="Acceso creado" onClose={onClose} wide>
      <div className="flex flex-col gap-4">
        <p className="m-0 text-ink-2">
          {access.name || access.email} ya puede entrar al panel de <strong className="text-ink">{access.gymName}</strong>.
          {access.password ? ' Envíele estos datos:' : ' Ya tenía una cuenta de Recallyah, así que entra con su contraseña de siempre.'}
        </p>
        <dl className="access-box">
          <div>
            <dt>Correo</dt>
            <dd>{access.email}</dd>
          </div>
          {access.password && (
            <div>
              <dt>Contraseña</dt>
              <dd className="access-pass">{access.password}</dd>
            </div>
          )}
        </dl>
        {access.password && <p className="invite-note">Guárdela o envíela ahora: por seguridad no se vuelve a mostrar.</p>}
        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" className="btn" onClick={() => copy(message, 'Mensaje copiado.')}>
            <Copy size={16} aria-hidden />
            Copiar mensaje
          </button>
          <a className="btn btn-primary no-underline" href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">
            <Send size={16} aria-hidden />
            Enviar por WhatsApp
          </a>
        </div>
        <div className="flex justify-end">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Listo
          </button>
        </div>
      </div>
    </Modal>
  )
}
