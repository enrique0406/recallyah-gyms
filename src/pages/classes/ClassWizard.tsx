import { useEffect, useMemo, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import {
  CalendarClock,
  ClipboardList,
  Search,
  Send,
  UsersRound,
} from "lucide-react";
import * as api from "../../lib/api";
import type { AudienceMember, ClassFields } from "../../lib/api";
import DateField from "../../components/DateField";
import { useSede } from "../../data/sede";
import { SedeSelect } from "../../components/SedeBar";
import { useToast } from "../../components/toast";
import {
  Loading,
  FormPage,
  Modal,
  SelectField,
  TextArea,
  TextField,
  useLoad,
} from "../../components/ui";
import FieldsEditor, { cleanFields } from "./FieldsEditor";

// Nueva clase / editar clase: cuatro pasos cortos en una ventana (igual que "Agregar cliente").
// Borrador = no se envía nada; "Publicar y avisar" la manda a la app y notifica a las personas elegidas.

const pad = (n: number) => String(n).padStart(2, "0");
const dateKey = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const timeKey = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const DURATIONS = [30, 45, 50, 60, 75, 90, 120];

const STEPS = [
  {
    title: "Clase",
    icon: ClipboardList,
    color: "azul",
    ask: "¿Qué clase es?",
    sub: "El nombre y, si quiere, la rutina que se trabaja.",
  },
  {
    title: "Cuándo y dónde",
    icon: CalendarClock,
    color: "verde",
    ask: "Cuándo y dónde",
    sub: "Día, hora, lugar, instructor y cuántos cupos hay.",
  },
  {
    title: "Invitados",
    icon: UsersRound,
    color: "coral",
    ask: "¿A quién se le envía?",
    sub: "La app les avisa y ellos responden desde el celular.",
  },
  {
    title: "Publicar",
    icon: Send,
    color: "dorado",
    ask: "Revise y publique",
    sub: "Guárdela como borrador o envíela ahora.",
  },
] as const;

export default function ClassWizard({
  id,
  initialDay,
  onClose,
  onSaved,
}: {
  id?: string;
  initialDay?: string | null;
  onClose: () => void;
  onSaved: (id: string) => void;
}) {
  const editing = !!id;
  const toast = useToast();
  const members = useLoad(api.classAudience, []);
  const config = useLoad(api.classConfig, []);
  const routines = useLoad(() => api.routines(null), []);
  const current = useLoad(
    () => (id ? api.gymClass(id) : Promise.resolve(null)),
    [id],
  );
  const { sedeId, multi, branches: sedes } = useSede();

  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(0);
  const [title, setTitle] = useState("");
  const [branchId, setBranchId] = useState<string>(
    editing ? "" : (sedeId ?? ""),
  );
  const [routineId, setRoutineId] = useState("");
  const [day, setDay] = useState(() =>
    initialDay && /^\d{4}-\d{2}-\d{2}$/.test(initialDay)
      ? initialDay
      : dateKey(new Date(Date.now() + 86_400_000)),
  );
  const [time, setTime] = useState("18:00");
  const [duration, setDuration] = useState(60);
  const [instructor, setInstructor] = useState("");
  const [location, setLocation] = useState("");
  const [capacity, setCapacity] = useState("");
  const [description, setDescription] = useState("");
  const [audience, setAudience] = useState<"all" | "selected">("all");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [q, setQ] = useState("");
  const [custom, setCustom] = useState(false);
  const [fields, setFields] = useState<ClassFields | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(!id);
  const [pendingPublish, setPendingPublish] = useState<boolean | null>(null);

  useEffect(() => {
    if (!config.data) return;
    setFields((f) => f ?? config.data);
  }, [config.data]);

  useEffect(() => {
    const c = current.data;
    if (!c || loaded) return;
    const d = new Date(c.startsAt);
    setTitle(c.title);
    setBranchId(c.branchId ?? "");
    setRoutineId(c.routineId ?? "");
    setDay(dateKey(d));
    setTime(timeKey(d));
    setDuration(c.durationMin);
    setInstructor(c.instructor ?? "");
    setLocation(c.location ?? "");
    setCapacity(c.capacity ? String(c.capacity) : "");
    setDescription(c.description ?? "");
    setAudience(c.audience);
    setPicked(new Set(c.memberIds));
    setFields(c.fields);
    setCustom(true);
    setLoaded(true);
  }, [current.data, loaded]);

  const list = members.data ?? [];
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t
      ? list.filter((m) =>
          `${m.fullName} ${m.email} ${m.phone ?? ""}`.toLowerCase().includes(t),
        )
      : list;
  }, [list, q]);
  const recipients = audience === "all" ? list.length : picked.size;
  const withApp = (
    audience === "all" ? list : list.filter((m) => picked.has(m.id))
  ).filter((m) => m.hasApp).length;
  const locked = editing && current.data?.status !== "draft";
  const ready = members.data && fields && loaded;

  if (!ready)
    return (
      <FormPage
        title={editing ? "Editar clase" : "Nueva clase"}
        onClose={onClose}
      >
        {(members.error && !members.data) || (config.error && !config.data) ? (
          <p className="font-bold text-late">{members.error ?? config.error}</p>
        ) : (
          <Loading />
        )}
      </FormPage>
    );

  const toggle = (m: AudienceMember) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(m.id)) n.delete(m.id);
      else n.add(m.id);
      return n;
    });

  const go = (i: number) => {
    setStep(i);
    setReached((r) => Math.max(r, i));
  };
  const last = step === STEPS.length - 1;

  const next = (e: FormEvent) => {
    e.preventDefault();
    if (step === 2 && audience === "selected" && picked.size === 0 && !locked)
      return setError("Elija al menos una persona.");
    setError(null);
    go(step + 1);
  };

  const save = (publish: boolean) => {
    if (!editing && multi && pendingPublish === null) return setPendingPublish(publish);
    void doSave(publish);
  };

  const doSave = async (publish: boolean) => {
    setError(null);
    if (!title.trim()) return setError("Falta el nombre de la clase.");
    if (audience === "selected" && picked.size === 0)
      return setError("Elija al menos una persona.");
    const startsAt = new Date(`${day}T${time}`);
    if (Number.isNaN(startsAt.getTime()))
      return setError("Revise el día y la hora.");
    const body: api.ClassInput = {
      title: title.trim(),
      branchId: branchId || null,
      routineId: routineId || null,
      description: description.trim() || null,
      instructor: instructor.trim() || null,
      location: location.trim() || null,
      startsAt: startsAt.toISOString(),
      durationMin: duration,
      capacity: capacity ? Number(capacity) : null,
      audience,
      memberIds: audience === "selected" ? [...picked] : undefined,
      fields: custom ? cleanFields(fields) : undefined,
      publish,
    };
    setBusy(true);
    try {
      const r = editing ? { id: id! } : await api.createClass(body);
      if (editing) {
        await api.updateClass(id!, body);
        if (publish) await api.publishClass(id!);
      }
      toast.show(
        publish
          ? "Publicada: la app avisó a las personas elegidas."
          : editing
            ? "Cambios guardados."
            : "Guardada como borrador.",
      );
      onSaved(r.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar.");
      setBusy(false);
    }
  };

  const cur = STEPS[step];
  const Icon = cur.icon;
  const routineName = (routines.data ?? []).find(
    (r) => r.id === routineId,
  )?.name;
  const when = new Intl.DateTimeFormat("es", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(`${day}T12:00`));

  return (
    <FormPage
      title={editing ? "Editar clase" : "Nueva clase"}
      onClose={onClose}
    >
      {pendingPublish !== null && (
        <Modal title="Confirme el gimnasio" onClose={() => setPendingPublish(null)}>
          <p className="mb-6 text-ink-2">
            Va a crear esta clase en{" "}
            <strong>{branchId ? sedes.find((b) => b.id === branchId)?.name ?? "ese gimnasio" : "Todos los gimnasios"}</strong>. ¿Es correcto?
          </p>
          {error && <p className="mb-4 font-bold text-late">{error}</p>}
          <div className="flex flex-wrap justify-end gap-3">
            <button className="btn" onClick={() => setPendingPublish(null)} disabled={busy}>
              Cancelar
            </button>
            <button className="btn btn-primary" onClick={() => void doSave(pendingPublish)} disabled={busy}>
              {busy ? "Guardando…" : "Sí, crear aquí"}
            </button>
          </div>
        </Modal>
      )}
      <form onSubmit={next} className="flex flex-col gap-4">
        <ol className="wiz-steps" aria-label="Pasos">
          {STEPS.map((s, i) => (
            <li
              key={s.title}
              className={i === step ? "is-now" : i < step ? "is-done" : ""}
              aria-current={i === step ? "step" : undefined}
            >
              <button
                type="button"
                className="wz-step"
                disabled={!editing && i > reached}
                onClick={() => setStep(i)}
              >
                <span>{i + 1}</span>
                {s.title}
              </button>
            </li>
          ))}
        </ol>

        <div
          className="wz-head"
          style={{ "--mc": `var(--c-${cur.color})` } as CSSProperties}
        >
          <span className="wz-icon" aria-hidden>
            <Icon size={22} />
          </span>
          <div>
            <p className="wz-title">{cur.ask}</p>
            <p className="wz-sub">{cur.sub}</p>
          </div>
        </div>

        {step === 0 && (
          <>
            <TextField
              label="Nombre de la clase"
              required
              value={title}
              maxLength={120}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej.: Spinning"
              autoFocus={!editing}
            />
            <SelectField
              label="Rutina de la clase (opcional)"
              value={routineId}
              onChange={(e) => setRoutineId(e.target.value)}
              hint={
                (routines.data ?? []).length === 0
                  ? "Todavía no hay rutinas: créelas en Rutinas."
                  : "Los clientes ven los ejercicios al abrir la clase en la app."
              }
            >
              <option value="">Sin rutina</option>
              {(routines.data ?? []).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </SelectField>
            <TextArea
              label="Descripción (opcional)"
              value={description}
              maxLength={1000}
              rows={3}
              onChange={(e) => setDescription(e.target.value)}
            />
          </>
        )}

        {step === 1 && (
          <>
            <div className="grid grid-cols-3 items-start gap-4 max-md:grid-cols-1">
              <DateField
                label="Día"
                required
                value={day}
                onChange={(e) => setDay(e.target.value)}
              />
              <TextField
                label="Hora"
                type="time"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
              <SelectField
                label="Duración"
                value={String(duration)}
                onChange={(e) => setDuration(Number(e.target.value))}
              >
                {DURATIONS.map((d) => (
                  <option key={d} value={d}>
                    {d} min
                  </option>
                ))}
              </SelectField>
            </div>
            <div className="grid grid-cols-3 items-start gap-4 max-md:grid-cols-1">
              <TextField
                label="Instructor"
                value={instructor}
                maxLength={120}
                onChange={(e) => setInstructor(e.target.value)}
              />
              <TextField
                label="Lugar"
                value={location}
                maxLength={120}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Ej.: Sala 2"
              />
              <TextField
                label="Cupos"
                type="number"
                min={1}
                max={2000}
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                hint="Vacío = sin límite"
              />
            </div>
            <div className="max-w-xs">
              <SedeSelect value={branchId} onChange={setBranchId} />
            </div>
          </>
        )}

        {step === 2 && (
          <>
            {locked && (
              <p className="wz-note">
                Esta clase ya está publicada: no se puede cambiar a quién se
                envió.
              </p>
            )}
            <div className="flex gap-2" role="group" aria-label="Destinatarios">
              {(
                [
                  ["all", "Todos los clientes"],
                  ["selected", "Personas elegidas"],
                ] as const
              ).map(([v, label]) => (
                <button
                  key={v}
                  type="button"
                  className="wiz-chip"
                  aria-pressed={audience === v}
                  disabled={locked}
                  onClick={() => setAudience(v)}
                >
                  {label}
                </button>
              ))}
            </div>
            {audience === "selected" && (
              <>
                <label className="picker-search">
                  <span className="sr-only">Buscar</span>
                  <Search size={19} aria-hidden />
                  <input
                    type="search"
                    placeholder="Buscar por nombre, correo o teléfono"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                  />
                </label>
                <ul className="picker-list m-0 list-none" aria-label="Clientes">
                  {shown.map((m) => (
                    <li key={m.id}>
                      <label className="picker-item cursor-pointer">
                        <input
                          type="checkbox"
                          className="h-5 w-5 accent-[var(--accent)]"
                          checked={picked.has(m.id)}
                          disabled={locked}
                          onChange={() => toggle(m)}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-bold">
                            {m.fullName}
                          </span>
                          <span className="block truncate text-sm text-ink-2">
                            {m.phone ?? m.email}
                          </span>
                        </span>
                        {!m.hasApp && (
                          <span className="chip text-xs">Sin la app</span>
                        )}
                      </label>
                    </li>
                  ))}
                  {shown.length === 0 && (
                    <li className="p-4 text-center text-ink-2">
                      Nadie coincide con la búsqueda.
                    </li>
                  )}
                </ul>
              </>
            )}
            <p className="wz-note">
              {recipients} {recipients === 1 ? "persona" : "personas"} ·{" "}
              {withApp} con la app instalada. El aviso solo llega a quienes ya
              tienen la app con ese correo.
            </p>
          </>
        )}

        {step === 3 && (
          <>
            <div className="wz-summary">
              <strong>{title || "Sin nombre"}</strong>
              <span className="first-letter:uppercase">
                {when} · {time} · {duration} min
              </span>
              <span>
                {[
                  instructor,
                  location,
                  capacity ? `${capacity} cupos` : "Sin límite de cupos",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
              <span>
                {routineName ? `Rutina: ${routineName} · ` : ""}
                {recipients} {recipients === 1 ? "invitado" : "invitados"}
              </span>
            </div>
            <label className="flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                className="h-5 w-5 accent-[var(--accent)]"
                checked={custom}
                onChange={(e) => setCustom(e.target.checked)}
              />
              Cambiar los datos que se piden solo en esta clase
            </label>
            {custom ? (
              fields && <FieldsEditor value={fields} onChange={setFields} />
            ) : (
              <p className="m-0 text-sm text-ink-2">
                Se usan los datos que pide el gimnasio (los define en “Datos que
                pide”).
              </p>
            )}
            {locked && (
              <p className="wz-note">
                Esta clase ya está publicada: si cambia la hora o el lugar, la
                app avisa a quienes se apuntaron.
              </p>
            )}
          </>
        )}

        {error && (
          <p className="m-0 font-bold text-late" role="alert">
            {error}
          </p>
        )}
        <div className="wz-foot">
          {step > 0 ? (
            <button
              type="button"
              className="btn"
              onClick={() => setStep(step - 1)}
              disabled={busy}
            >
              Atrás
            </button>
          ) : (
            <button type="button" className="btn" onClick={onClose}>
              Cancelar
            </button>
          )}
          {last ? (
            <span className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={() => void save(false)}
              >
                {locked ? "Guardar cambios" : "Guardar borrador"}
              </button>
              {!locked && (
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={busy}
                  onClick={() => void save(true)}
                >
                  {busy ? "Guardando…" : withApp > 0 ? `Publicar y avisar a ${withApp}` : "Publicar"}
                </button>
              )}
            </span>
          ) : (
            <button className="btn btn-primary">Siguiente</button>
          )}
        </div>
      </form>
    </FormPage>
  );
}
