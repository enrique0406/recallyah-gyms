import { useEffect, useMemo, useRef, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Download,
  MessageSquare,
  Image as ImageIcon,
  Library,
  Play,
  Plus,
  Search,
  Smartphone,
  Minus,
  Trash2,
  Upload,
} from "lucide-react";
import * as api from "../../lib/api";
/* Desactivado: sede
import { useSede } from "../../data/sede";
import { SedeSelect } from "../../components/SedeBar";
*/
import type { Exercise, MuscleGroup, RoutineLevel } from "../../lib/api";
import { useToast } from "../../components/toast";
import { Confirm, ErrorBox, Modal, SkeletonEditor, TextField } from "../../components/ui";
import { MUSCLES, MUSCLE_LABEL } from "../../lib/format";
import { WEEK, daysShort, daysText } from "../../lib/week";
import AssignDialog from "./AssignDialog";

// ─────────────────────────────────────────────────────────────────────────────
// CONSTRUCTOR DE RUTINAS — una sola columna, sin arrastrar:
//   una rutina son una o varias CARPETAS (como las ve la persona en la app): cada una lleva
//   su nombre (ej.: Brazo), sus días de la semana
//   y es una lista de ejercicios con sus series,
//   repeticiones y descanso escritos ahí mismo.
//   "Agregar ejercicio" abre un buscador compacto donde se pueden marcar varios.
//   Los ejercicios se crean uno a uno o se importan de un Excel.
// ─────────────────────────────────────────────────────────────────────────────

interface Item {
  key: string;
  exerciseId: string;
  name: string;
  muscleGroup: MuscleGroup;
  mediaUrl: string | null;
  sets: number;
  reps: number;
  restSec: number;
  note: string;
  youtubeUrl?: string | null;
}
interface Block {
  key: string;
  name: string;
  days: number[];
  items: Item[];
}

let seq = 0;
const newKey = () => `k${++seq}`;

const DEFAULTS = { sets: 3, reps: 12, restSec: 60 };

function fromExercise(e: Exercise): Item {
  return {
    key: newKey(),
    exerciseId: e.id,
    name: e.name,
    muscleGroup: e.muscleGroup,
    mediaUrl: e.mediaUrl,
    youtubeUrl: e.youtubeUrl ?? null,
    note: "",
    ...DEFAULTS,
  };
}

const move = <T,>(list: T[], from: number, to: number): T[] => {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [x] = next.splice(from, 1);
  next.splice(to, 0, x);
  return next;
};

// ── Asistente de 3 pasos ─────────────────────────────────────────────────────
// 1) Enfoque y nivel (el nombre se genera solo) · 2) Días (cada día es una sección)
// · 3) Ejercicios de cada día. La estructura es siempre rutina → día → ejercicios.

const FOCUSES: Array<{ value: MuscleGroup; label: string; hint: string }> = [
  { value: "LEGS", label: "Pierna", hint: "Cuádriceps, glúteos y femorales" },
  { value: "CHEST", label: "Pecho", hint: "Press, aperturas y flexiones" },
  { value: "BACK", label: "Espalda", hint: "Jalones, remos y dominadas" },
  { value: "ARMS", label: "Brazo", hint: "Bíceps, tríceps y hombro" },
  { value: "FULL_BODY", label: "Full body", hint: "Cuerpo completo y abdomen" },
];
const LEVELS: Array<{ value: RoutineLevel; label: string; hint: string }> = [
  { value: "BEGINNER", label: "Principiante", hint: "Está empezando" },
  { value: "INTERMEDIATE", label: "Promedio", hint: "Entrena con constancia" },
  { value: "ADVANCED", label: "Avanzado", hint: "Mucha experiencia" },
];

const dayName = (n: number) => {
  const d = WEEK.find((x) => x.n === n)?.long ?? "";
  return d.charAt(0).toUpperCase() + d.slice(1);
};
const weekIndex = (b: Block) => WEEK.findIndex((d) => d.n === b.days[0]);
const byWeek = (bs: Block[]) =>
  [...bs].sort((a, b) => (a.days.length ? weekIndex(a) : 99) - (b.days.length ? weekIndex(b) : 99));

export default function RoutineEditor() {
  const { id = "nueva" } = useParams();
  const isNew = id === "nueva";
  const [params] = useSearchParams();
  // Con ?miembro=… se ajusta la copia de una sola persona; la plantilla no cambia.
  const memberId = params.get("miembro");
  const nav = useNavigate();
  const toast = useToast();

  const [step, setStep] = useState<1 | 2 | 3>(isNew ? 1 : 3);
  const [focus, setFocus] = useState<MuscleGroup | null>(null);
  const [level, setLevel] = useState<RoutineLevel | null>(null);
  const [legacyName, setLegacyName] = useState("");
  const [blocks, setBlocks] = useState<Block[] | null>(isNew ? [] : null);
  const [savedId, setSavedId] = useState<string | null>(isNew ? null : id);
  const [library, setLibrary] = useState<Exercise[] | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [assigning, setAssigning] = useState<{ id: string; name: string } | null>(null);
  const [picking, setPicking] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const name =
    focus && level
      ? `${FOCUSES.find((f) => f.value === focus)?.label} — ${LEVELS.find((l) => l.value === level)?.label}`
      : legacyName;

  useEffect(() => {
    api
      .exercises()
      .then((lib) => {
        setLibrary(lib);
      })
      .catch((e) => setLoadError(e.message));
    if (isNew) return;
    api
      .routine(id)
      .then((r) => {
        setFocus(r.focus);
        setLevel(r.level);
        setLegacyName(r.name);
        // Rutinas viejas con varios días en una carpeta: se separan en un bloque por día.
        const out: Block[] = [];
        for (const b of r.blocks) {
          const days = b.days ?? [];
          const items = (): Item[] => b.exercises.map((e) => ({ ...e, key: newKey(), note: e.note ?? "" }));
          if (days.length <= 1) out.push({ key: newKey(), name: days.length ? dayName(days[0]) : b.name, days, items: items() });
          else for (const d of days) out.push({ key: newKey(), name: dayName(d), days: [d], items: items() });
        }
        setBlocks(byWeek(out));
      })
      .catch((e) => setLoadError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isNew]);

  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  if (loadError) return <ErrorBox text={loadError} />;
  if (!blocks || !library) return (
      <div className="mx-auto max-w-4xl xl:max-w-6xl">
        <SkeletonEditor />
      </div>
    );

  const update = (fn: (b: Block[]) => Block[]) => {
    setBlocks((cur) => (cur ? fn(cur) : cur));
    setDirty(true);
    setSaveError(null);
  };
  const patchBlock = (key: string, fn: (b: Block) => Block) =>
    update((bs) => bs.map((b) => (b.key === key ? fn(b) : b)));
  const patchItem = (blockKey: string, key: string, patch: Partial<Item>) =>
    patchBlock(blockKey, (b) => ({
      ...b,
      items: b.items.map((it) => (it.key === key ? { ...it, ...patch } : it)),
    }));
  const addTo = (blockKey: string, ex: Exercise) =>
    patchBlock(blockKey, (b) => ({ ...b, items: [...b.items, fromExercise(ex)] }));
  const removeItem = (blockKey: string, key: string) => {
    const before = blocks;
    patchBlock(blockKey, (b) => ({ ...b, items: b.items.filter((it) => it.key !== key) }));
    toast.show("Ejercicio quitado.", { undo: () => setBlocks(before) });
  };

  const chosenDays = new Set(blocks.flatMap((b) => b.days));
  const toggleDay = (n: number) => {
    if (chosenDays.has(n)) {
      const before = blocks;
      update((bs) => bs.filter((b) => !b.days.includes(n)));
      toast.show(`${dayName(n)} quitado.`, { undo: () => setBlocks(before) });
    } else {
      update((bs) => byWeek([...bs, { key: newKey(), name: dayName(n), days: [n], items: [] }]));
    }
  };

  const step1Ok = Boolean(focus && level) || (!isNew && Boolean(legacyName));
  const step2Ok = blocks.length > 0;

  const doSave = async () => {
    setSaveError(null);
    if (blocks.length === 0) return setSaveError("Elija al menos un día.");
    const empty = blocks.filter((b) => b.items.length === 0);
    if (empty.length)
      return setSaveError(`Agregue ejercicios en: ${empty.map((b) => b.name || "día sin nombre").join(", ")}.`);
    const body = {
      name,
      focus,
      level,
      blocks: blocks.map((b) => ({
        name: b.name.trim(),
        days: b.days,
        exercises: b.items.map((it) => ({ ...it, note: it.note || null })),
      })),
    };
    setSaving(true);
    try {
      let rid = savedId;
      if (rid) await api.saveRoutine(rid, body);
      else {
        rid = (await api.createRoutine(body)).id;
        setSavedId(rid);
      }
      setDirty(false);
      if (memberId) {
        toast.show("Rutina guardada. Ya la ve en la app.");
        nav(`/clientes/${memberId}`);
      } else setAssigning({ id: rid, name });
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setSaving(false);
    }
  };

  const back = memberId ? `/clientes/${memberId}` : "/rutinas";
  const pickBlock = blocks.find((b) => b.key === picking) ?? null;
  const go = (s: 1 | 2 | 3) => {
    if (s === 2 && !step1Ok) return;
    if (s === 3 && !(step1Ok && step2Ok)) return;
    setStep(s);
  };
  const stepTitles = ["Enfoque y nivel", "Días", "Ejercicios"];

  return (
    <div className="mx-auto max-w-4xl xl:max-w-6xl">
      <div className="mb-5 flex flex-col gap-2">
        <Link
          to={back}
          className="btn btn-ghost -ml-3 self-start"
          onClick={(e) => {
            if (dirty) {
              e.preventDefault();
              setLeaving(true);
            }
          }}
        >
          <ArrowLeft size={16} aria-hidden />
          {memberId ? "Volver" : "Rutinas"}
        </Link>
        <h1>{isNew ? "Nueva rutina" : "Editar rutina"}</h1>
        {name && <p className="wz-name m-0">{name}</p>}
        {memberId && (
          <p className="m-0 text-ink-2">Está ajustando la rutina de una sola persona. La plantilla original no cambia.</p>
        )}
      </div>

      <ol className="wz-steps" aria-label="Pasos">
        {stepTitles.map((t, i) => (
          <li key={t}>
            <button
              type="button"
              className="wz-step"
              aria-current={step === i + 1 ? "step" : undefined}
              data-done={step > i + 1}
              onClick={() => go((i + 1) as 1 | 2 | 3)}
            >
              <b>{step > i + 1 ? <Check size={14} strokeWidth={3} aria-hidden /> : i + 1}</b>
              {t}
            </button>
          </li>
        ))}
      </ol>

      {step === 1 && (
        <section className="panel wz-card" aria-label="Enfoque y nivel">
          <h2>¿Qué quiere trabajar?</h2>
          <div className="wz-grid" role="group" aria-label="Enfoque">
            {FOCUSES.map((f) => (
              <button
                key={f.value}
                type="button"
                className="wz-choice"
                aria-pressed={focus === f.value}
                onClick={() => {
                  setFocus(f.value);
                  setDirty(true);
                }}
              >
                <b>{f.label}</b>
                <span>{f.hint}</span>
              </button>
            ))}
          </div>
          <h2 className="mt-6">¿Para qué nivel?</h2>
          <div className="wz-grid wz-grid-3" role="group" aria-label="Nivel">
            {LEVELS.map((l) => (
              <button
                key={l.value}
                type="button"
                className="wz-choice"
                aria-pressed={level === l.value}
                onClick={() => {
                  setLevel(l.value);
                  setDirty(true);
                }}
              >
                <b>{l.label}</b>
                <span>{l.hint}</span>
              </button>
            ))}
          </div>
          <div className="wz-foot">
            <span className="text-ink-2">
              {focus && level ? `Se llamará “${name}”.` : "Elija el enfoque y el nivel para seguir."}
            </span>
            <button className="btn btn-primary" disabled={!step1Ok} onClick={() => go(2)}>
              Siguiente
            </button>
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="panel wz-card" aria-label="Días">
          <h2>¿Qué días se entrena?</h2>
          <p className="m-0 text-ink-2">Cada día que elija tendrá sus propios ejercicios.</p>
          <div className="wk-chips wz-days" role="group" aria-label="Días de la semana">
            {WEEK.map((d) => (
              <button
                key={d.n}
                type="button"
                className="wk-chip"
                aria-pressed={chosenDays.has(d.n)}
                aria-label={d.long}
                onClick={() => toggleDay(d.n)}
              >
                {d.short}
              </button>
            ))}
          </div>
          <div className="wz-foot">
            <button className="btn" onClick={() => go(1)}>
              Atrás
            </button>
            <button className="btn btn-primary" disabled={!step2Ok} onClick={() => go(3)}>
              Siguiente
            </button>
          </div>
        </section>
      )}

      {step === 3 && (
        <>
          <div className="rt-layout">
            <section aria-label="Ejercicios por día" className="flex flex-col gap-4">
              {blocks.map((b) => (
                <article key={b.key} className="panel rt-day">
                  <header className="rt-day-top">
                    <h2>{b.name || "Sin día"}</h2>
                    {b.items.length > 0 && <span className="rt-label-count">{b.items.length}</span>}
                    {b.days.length !== 1 && (
                      <button
                        type="button"
                        className="rt-icon rt-icon-danger ml-auto"
                        onClick={() => update((bs) => bs.filter((x) => x.key !== b.key))}
                        aria-label="Quitar este bloque"
                        title="Quitar"
                      >
                        <Trash2 size={18} aria-hidden />
                      </button>
                    )}
                  </header>
                  {b.items.length === 0 ? (
                    <p className="rt-empty">Sin ejercicios todavía. Agregue el primero abajo.</p>
                  ) : (
                    <div className="rt-table">
                      {b.items.map((it, n) => (
                        <ItemRow
                          key={it.key}
                          item={it}
                          first={n === 0}
                          last={n === b.items.length - 1}
                          onChange={(p) => patchItem(b.key, it.key, p)}
                          onMove={(d) =>
                            patchBlock(b.key, (x) => ({ ...x, items: move(x.items, n, n + d) }))
                          }
                          onRemove={() => removeItem(b.key, it.key)}
                        />
                      ))}
                    </div>
                  )}
                  <button className="btn rt-add" onClick={() => setPicking(b.key)}>
                    <Plus size={15} aria-hidden />
                    Agregar ejercicio
                  </button>
                </article>
              ))}
            </section>
            <aside className="rt-preview max-xl:hidden" aria-label="Así se ve en la app">
              <AppPreview name={name} blocks={blocks} />
            </aside>
          </div>

          {saveError && (
            <p className="mt-4 font-bold text-late" role="alert">
              {saveError}
            </p>
          )}
          <div className="wz-foot">
            <button className="btn" onClick={() => go(2)}>
              Atrás
            </button>
            <span className="flex flex-wrap gap-3">
              <button className="btn xl:hidden" onClick={() => setPreviewing(true)}>
                <Smartphone size={15} aria-hidden />
                Ver en la app
              </button>
              <button className="btn btn-primary" onClick={doSave} disabled={saving}>
                {saving ? "Guardando…" : memberId ? "Guardar" : "Guardar y asignar"}
              </button>
            </span>
          </div>
        </>
      )}

      {previewing && (
        <Modal title="Así se ve en la app" onClose={() => setPreviewing(false)}>
          <AppPreview name={name} blocks={blocks} />
        </Modal>
      )}

      {leaving && (
        <Confirm
          title="Hay cambios sin guardar"
          confirmLabel="Salir sin guardar"
          danger
          onClose={() => setLeaving(false)}
          onConfirm={() => {
            setDirty(false);
            nav(back);
          }}
        >
          Si sale ahora, se pierden los cambios que hizo en esta rutina. ¿Quiere salir igual?
        </Confirm>
      )}

      {pickBlock && (
        <ExercisePicker
          block={pickBlock}
          focus={focus}
          library={library}
          setLibrary={setLibrary}
          onAdd={(e) => addTo(pickBlock.key, e)}
          onClose={() => setPicking(null)}
        />
      )}

      {assigning && (
        <AssignDialog
          routine={assigning}
          onClose={() => {
            setAssigning(null);
            toast.show("Rutina guardada.");
            nav(back);
          }}
          onDone={(n) => {
            setAssigning(null);
            toast.show(`Rutina asignada a ${n} ${n === 1 ? "persona" : "personas"}.`);
            nav(back);
          }}
        />
      )}
    </div>
  );
}

// ── Tutorial visual del ejercicio (imagen/GIF o YouTube) ─────────────────────

function youtubeId(u?: string | null): string | null {
  if (!u) return null;
  const m = u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/))([\w-]{11})/);
  return m ? m[1] : null;
}
const imageOf = (e: { mediaUrl: string | null }) => (e.mediaUrl && !youtubeId(e.mediaUrl) ? e.mediaUrl : null);

function MediaModal({
  title,
  mediaUrl,
  youtubeUrl,
  onClose,
}: {
  title: string;
  mediaUrl: string | null;
  youtubeUrl?: string | null;
  onClose: () => void;
}) {
  const img = imageOf({ mediaUrl });
  const yt = youtubeId(youtubeUrl) ?? youtubeId(mediaUrl);
  const link = youtubeUrl || (mediaUrl && !img ? mediaUrl : null);
  return (
    <Modal title={title} onClose={onClose}>
      <div className="flex flex-col gap-4">
        {img && <img className="rt-media-img" src={img} alt={`Cómo se hace: ${title}`} />}
        {yt && (
          <iframe
            className="rt-media-video"
            src={`https://www.youtube-nocookie.com/embed/${yt}`}
            title={`Video: ${title}`}
            allow="encrypted-media; picture-in-picture"
            allowFullScreen
          />
        )}
        {!yt && link && (
          <a className="btn" href={link} target="_blank" rel="noreferrer">
            Abrir el video
          </a>
        )}
      </div>
    </Modal>
  );
}

// ── Una fila de ejercicio ────────────────────────────────────────────────────

function ItemRow({
  item,
  first,
  last,
  onChange,
  onMove,
  onRemove,
}: {
  item: Item;
  first: boolean;
  last: boolean;
  onChange: (p: Partial<Item>) => void;
  onMove: (d: -1 | 1) => void;
  onRemove: () => void;
}) {
  const [noteOpen, setNoteOpen] = useState(Boolean(item.note));
  const [showMedia, setShowMedia] = useState(false);
  const hasMedia = Boolean(item.mediaUrl || item.youtubeUrl);
  return (
    <div className="rt-item">
      <div className="rt-item-top">
        <span className="flex min-w-0 items-center gap-3">
          {hasMedia && (
            <button
              type="button"
              className="rt-thumb"
              onClick={() => setShowMedia(true)}
              aria-label={`Ver cómo se hace ${item.name}`}
              title="Ver cómo se hace"
            >
              {imageOf(item) ? <img src={imageOf(item)!} alt="" loading="lazy" /> : <Play size={18} aria-hidden />}
            </button>
          )}
          <span className="min-w-0">
            <span className="block truncate text-[1.02rem] font-bold">{item.name}</span>
            <span className="rt-muscle">{MUSCLE_LABEL[item.muscleGroup]}</span>
          </span>
        </span>
        <span className="rt-actions">
          <button
            type="button"
            className="rt-icon"
            onClick={() => onMove(-1)}
            disabled={first}
            aria-label="Subir ejercicio"
            title="Subir"
          >
            <ArrowUp size={19} />
          </button>
          <button
            type="button"
            className="rt-icon"
            onClick={() => onMove(1)}
            disabled={last}
            aria-label="Bajar ejercicio"
            title="Bajar"
          >
            <ArrowDown size={19} />
          </button>
          <button
            type="button"
            className="rt-icon rt-icon-accent"
            onClick={() => setNoteOpen((o) => !o)}
            aria-label="Nota"
            title="Nota"
          >
            <MessageSquare size={19} />
          </button>
          <button
            type="button"
            className="rt-icon rt-icon-danger"
            onClick={onRemove}
            aria-label={`Quitar ${item.name}`}
            title="Quitar"
          >
            <Trash2 size={19} />
          </button>
        </span>
      </div>
      <div className="rt-controls">
        <label className="rt-field">
          <span>Series</span>
          <Stepper
            label="Series"
            value={item.sets}
            min={1}
            max={20}
            onChange={(sets) => onChange({ sets })}
          />
        </label>
        <label className="rt-field">
          <span>Repeticiones</span>
          <Stepper
            label="Repeticiones"
            value={item.reps}
            min={1}
            max={200}
            onChange={(reps) => onChange({ reps })}
          />
        </label>
        <div className="rt-field">
          <span>Descanso</span>
          <Rest
            value={item.restSec}
            onChange={(restSec) => onChange({ restSec })}
          />
        </div>
      </div>
      {noteOpen && (
        <input
          className="input rt-note"
          aria-label={`Nota de ${item.name}`}
          maxLength={500}
          placeholder="Nota (ej.: bajar lento)"
          value={item.note}
          onChange={(e) => onChange({ note: e.target.value })}
        />
      )}
      {showMedia && (
        <MediaModal title={item.name} mediaUrl={item.mediaUrl} youtubeUrl={item.youtubeUrl} onClose={() => setShowMedia(false)} />
      )}
    </div>
  );
}

/** Contador estilo iPhone: − número +. El número también se puede escribir. */
function Stepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
}) {
  const [text, setText] = useState<string | null>(null);
  const clamp = (n: number) => Math.max(min, Math.min(max, n));
  return (
    <span className="st">
      <button
        type="button"
        className="st-btn"
        aria-label={`Menos ${label.toLowerCase()}`}
        onClick={() => onChange(clamp(value - 1))}
        disabled={value <= min}
      >
        <Minus size={20} />
      </button>
      <input
        className="st-val"
        inputMode="numeric"
        aria-label={label}
        value={text ?? String(value)}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          const v = e.target.value.replace(/\D/g, "").slice(0, 3);
          setText(v);
          if (v !== "") onChange(clamp(Number(v)));
        }}
        onBlur={() => setText(null)}
      />
      <button
        type="button"
        className="st-btn"
        aria-label={`Más ${label.toLowerCase()}`}
        onClick={() => onChange(clamp(value + 1))}
        disabled={value >= max}
      >
        <Plus size={20} />
      </button>
    </span>
  );
}

const RESTS = [0, 15, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300];
const restWords = (sec: number) =>
  sec === 0
    ? "Sin descanso"
    : sec < 60
      ? `${sec} seg`
      : sec % 60
        ? `${Math.floor(sec / 60)} min ${sec % 60} s`
        : `${sec / 60} min`;

/** Descanso con − y +: pasa por tiempos cómodos (30 seg, 1 min…) sin escribir números. */
function Rest({
  value,
  onChange,
}: {
  value: number;
  onChange: (n: number) => void;
}) {
  const at = RESTS.reduce(
    (best, r, i) =>
      Math.abs(r - value) < Math.abs(RESTS[best] - value) ? i : best,
    0,
  );
  return (
    <span className="st">
      <button
        type="button"
        className="st-btn"
        aria-label="Menos descanso"
        onClick={() => onChange(RESTS[Math.max(0, at - 1)])}
        disabled={at === 0}
      >
        <Minus size={20} />
      </button>
      <output className="st-val" aria-live="polite">
        {restWords(value)}
      </output>
      <button
        type="button"
        className="st-btn"
        aria-label="Más descanso"
        onClick={() => onChange(RESTS[Math.min(RESTS.length - 1, at + 1)])}
        disabled={at === RESTS.length - 1}
      >
        <Plus size={20} />
      </button>
    </span>
  );
}

// ── Buscador de ejercicios ───────────────────────────────────────────────────

const plain = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Ventana compacta: busca, marca varios y sigue abierta hasta tocar "Listo". */
function ExercisePicker({
  block,
  focus,
  library,
  setLibrary,
  onAdd,
  onClose,
}: {
  block: Block;
  focus: MuscleGroup | null;
  library: Exercise[];
  setLibrary: (fn: (l: Exercise[] | null) => Exercise[] | null) => void;
  onAdd: (e: Exercise) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const [muscle, setMuscle] = useState<MuscleGroup | null>(focus === "FULL_BODY" ? null : focus);
  const [mode, setMode] = useState<"list" | "new" | "import">("list");
  const [seeding, setSeeding] = useState(false);
  const toast = useToast();

  const addLibrary = async () => {
    setSeeding(true);
    try {
      const r = await api.seedBaseLibrary();
      setLibrary(() => null);
      const l = await api.exercises();
      setLibrary(() => l);
      toast.show(r.created ? `Agregamos ${r.created} ejercicios con foto.` : "Ya tiene toda la biblioteca de Recallyah.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo agregar la biblioteca.");
    } finally {
      setSeeding(false);
    }
  };

  const inBlock = useMemo(() => {
    const m = new Map<string, number>();
    block.items.forEach((it) =>
      m.set(it.exerciseId, (m.get(it.exerciseId) ?? 0) + 1),
    );
    return m;
  }, [block.items]);

  const list = useMemo(() => {
    const n = plain(q);
    return library.filter(
      (e) =>
        (!muscle || n || e.muscleGroup === muscle) &&
        (!n || plain(e.name).includes(n)),
    );
  }, [library, q, muscle]);

  if (mode === "new")
    return (
      <NewExercise
        initialMuscle={muscle ?? "CHEST"}
        onClose={() => setMode("list")}
        onCreated={(e) => {
          setLibrary((l) =>
            l
              ? [...l, e].sort((a, b) => a.name.localeCompare(b.name, "es"))
              : l,
          );
          onAdd(e);
          setMode("list");
          toast.show(`“${e.name}” creado y agregado.`);
        }}
      />
    );
  if (mode === "import")
    return (
      <ImportExercises
        onClose={() => setMode("list")}
        onDone={() => {
          api.exercises().then((l) => setLibrary(() => l));
          setMode("list");
        }}
      />
    );

  const added = block.items.length;
  return (
    <Modal
      title={
        block.days.length
          ? `Agregar ejercicios · ${daysText(block.days)}`
          : "Agregar ejercicios"
      }
      onClose={onClose}
      wide
    >
      <div className="picker">
        <div className="picker-sub">
          <span>Toque un ejercicio para agregarlo. Puede agregar varios.</span>
          <span className="picker-count">
            {added} {added === 1 ? "agregado" : "agregados"}
          </span>
        </div>

        <label className="picker-search">
          <span className="sr-only">Buscar ejercicio</span>
          <Search size={19} aria-hidden />
          <input
            type="search"
            placeholder="Buscar ejercicio"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            autoFocus
          />
        </label>

        <div className="picker-chips" role="group" aria-label="Grupo muscular">
          <button
            type="button"
            aria-pressed={muscle === null}
            onClick={() => setMuscle(null)}
          >
            Todos
          </button>
          {FOCUSES.map((f) => (
            <button
              key={f.value}
              type="button"
              aria-pressed={muscle === f.value}
              onClick={() => setMuscle(muscle === f.value ? null : f.value)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <ul className="picker-list" aria-label="Ejercicios">
          {list.map((e) => {
            const n = inBlock.get(e.id) ?? 0;
            return (
              <li key={e.id}>
                <button
                  type="button"
                  className={`picker-item ${n > 0 ? "is-added" : ""}`}
                  onClick={() => onAdd(e)}
                >
                  {imageOf(e) && <img className="pk-thumb" src={imageOf(e)!} alt="" loading="lazy" />}
                  <span className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-[1.02rem] font-bold">
                      {e.name}
                    </span>
                    <span className="rt-muscle">
                      {MUSCLE_LABEL[e.muscleGroup]}
                    </span>
                  </span>
                  <span
                    className="pk-add"
                    aria-label={
                      n > 0
                        ? `Agregado${n > 1 ? ` ${n} veces` : ""}`
                        : "Agregar"
                    }
                  >
                    {n > 0 ? (
                      <Check size={20} strokeWidth={3} />
                    ) : (
                      <Plus size={22} />
                    )}
                    {n > 1 && <b>{n}</b>}
                  </span>
                </button>
              </li>
            );
          })}
          {list.length === 0 && (
            <li className="p-4 text-center text-ink-2">
              {library.length === 0
                ? "Todavía no hay ejercicios. Agregue la biblioteca de Recallyah (con fotos) o cree los suyos."
                : "No hay ejercicios con ese nombre. Puede crearlo con el botón de abajo."}
            </li>
          )}
        </ul>

        <div className="picker-foot">
          <button
            type="button"
            className="rt-btn rt-btn-accent"
            onClick={() => setMode("new")}
          >
            <Plus size={18} aria-hidden />
            Crear ejercicio
          </button>
          <button
            type="button"
            className="rt-btn"
            onClick={() => setMode("import")}
          >
            <Upload size={18} aria-hidden />
            Importar de Excel
          </button>
          <button type="button" className="rt-btn rt-btn-accent" onClick={addLibrary} disabled={seeding}>
            <Library size={18} aria-hidden />
            {seeding ? "Agregando…" : "Biblioteca Recallyah"}
          </button>
          <button
            type="button"
            className="btn btn-primary picker-done"
            onClick={onClose}
          >
            Listo
          </button>
        </div>
      </div>
    </Modal>
  );
}

function NewExercise({
  initialMuscle,
  onClose,
  onCreated,
}: {
  initialMuscle: MuscleGroup;
  onClose: () => void;
  onCreated: (e: Exercise) => void;
}) {
  const [name, setName] = useState("");
  const [muscle, setMuscle] = useState<MuscleGroup>(FOCUSES.some((f) => f.value === initialMuscle) ? initialMuscle : "LEGS");
  const [url, setUrl] = useState("");
  const [yt, setYt] = useState("");
  const [uploading, setUploading] = useState(false);
  const pickImage = async (f: File | undefined) => {
    if (!f) return;
    setError(null);
    setUploading(true);
    try {
      setUrl((await api.uploadExerciseImage(f)).url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo subir la imagen.");
    } finally {
      setUploading(false);
    }
  };
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Modal title="Nuevo ejercicio" onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            onCreated(
              await api.createExercise({
                name: name.trim(),
                muscleGroup: muscle,
                mediaUrl: url.trim() || null,
                youtubeUrl: yt.trim() || null,
              }),
            );
          } catch (err) {
            setError(
              err instanceof Error ? err.message : "No se pudo guardar.",
            );
            setBusy(false);
          }
        }}
      >
        <TextField
          label="Nombre"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
          minLength={2}
        />
        <div className="field">
          <span>Grupo muscular</span>
          <div
            className="picker-chips is-wrap"
            role="group"
            aria-label="Grupo muscular"
          >
            {FOCUSES.map((f) => (
              <button
                key={f.value}
                type="button"
                aria-pressed={muscle === f.value}
                onClick={() => setMuscle(f.value)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <span>Imagen o GIF (opcional)</span>
          <div className="flex items-center gap-3">
            {url ? <img className="pk-thumb" src={url} alt="" /> : <span className="pk-thumb grid place-items-center text-ink-3"><ImageIcon size={18} aria-hidden /></span>}
            <label className="btn cursor-pointer">
              <Upload size={15} aria-hidden />
              {uploading ? "Subiendo…" : url ? "Cambiar imagen" : "Subir imagen"}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="sr-only"
                disabled={uploading}
                onChange={(e) => {
                  void pickImage(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
            {url && (
              <button type="button" className="btn btn-ghost" onClick={() => setUrl("")}>
                Quitar
              </button>
            )}
          </div>
          <small>JPG, PNG, GIF o WEBP, hasta 3 MB.</small>
        </div>
        <TextField
          label="Video (opcional)"
          type="url"
          placeholder="Link de YouTube o TikTok"
          value={yt}
          onChange={(e) => setYt(e.target.value)}
        />
        {error && <p className="font-bold text-late">{error}</p>}
        <div className="flex justify-end gap-3">
          <button type="button" className="btn" onClick={onClose}>
            Volver
          </button>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? "Guardando…" : "Guardar ejercicio"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

// ── Importar ejercicios de un Excel ──────────────────────────────────────────

const GROUP_WORDS: Array<[MuscleGroup, string[]]> = [
  ["CHEST", ["pecho", "pectoral", "chest"]],
  ["BACK", ["espalda", "dorsal", "back"]],
  [
    "LEGS",
    [
      "pierna",
      "gluteo",
      "cuadricep",
      "femoral",
      "pantorrilla",
      "leg",
      "tren inferior",
    ],
  ],
  ["SHOULDERS", ["hombro", "deltoide", "shoulder"]],
  ["ARMS", ["brazo", "biceps", "triceps", "antebrazo", "arm"]],
  ["CORE", ["abdomen", "abdominal", "core", "oblicuo"]],
  ["CARDIO", ["cardio", "aerobico", "resistencia"]],
];
const toGroup = (v: string): MuscleGroup | null => {
  const n = plain(v);
  if (!n) return null;
  return (
    GROUP_WORDS.find(([, words]) => words.some((w) => n.includes(w)))?.[0] ??
    null
  );
};

const EXAMPLES: string[][] = [
  ["Press de banca", "Pecho", ""],
  ["Jalón al pecho", "Espalda", ""],
  ["Sentadilla", "Pierna", ""],
  ["Press militar", "Hombro", ""],
  ["Curl de bíceps", "Brazo", ""],
  ["Plancha", "Abdomen", "https://www.youtube.com/watch?v=ejemplo"],
  ["Trote en banda", "Cardio", ""],
];

async function downloadExerciseTemplate() {
  const { default: writeExcelFile } = await import("write-excel-file/browser");
  const bold = (value: string) => ({ value, fontWeight: "bold" as const });
  await writeExcelFile([
    {
      data: [
        [
          "Ejercicio",
          "Grupo muscular",
          "Enlace de foto o video (opcional)",
        ].map(bold),
        ...EXAMPLES,
      ],
      sheet: "Ejercicios",
    },
    {
      data: [
        [bold("Grupos que puede usar")],
        ...MUSCLES.map((m) => [MUSCLE_LABEL[m]]),
      ],
      sheet: "Grupos",
    },
  ] as never).toFile("plantilla-ejercicios.xlsx");
}

function ImportExercises({
  onClose,
  onDone,
}: {
  onClose: () => void;
  onDone: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{
    created: number;
    skipped: number;
    unknown: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onFile = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const { readSheet } = await import("read-excel-file/browser");
      const raw = ((await readSheet(file)) as unknown[][])
        .map((r) => r.map((c) => (c == null ? "" : String(c).trim())))
        .filter((r) => r.some(Boolean));
      if (raw.length < 2) throw new Error("El archivo no tiene ejercicios.");
      const head = raw[0].map(plain);
      const find = (words: string[], fallback: number) => {
        const i = head.findIndex((h) => words.some((w) => h.includes(w)));
        return i >= 0 ? i : fallback;
      };
      const cName = find(["ejercicio", "nombre", "name"], 0);
      const cGroup = find(["grupo", "musculo", "muscle"], 1);
      const cUrl = find(["enlace", "video", "foto", "url"], 2);
      let unknown = 0;
      const rows = raw.slice(1).flatMap((r) => {
        const g = toGroup(r[cGroup] ?? "");
        if (!r[cName]) return [];
        if (!g) {
          unknown++;
          return [];
        }
        return [{ name: r[cName], muscleGroup: g, mediaUrl: r[cUrl] || null }];
      });
      if (rows.length === 0)
        throw new Error(
          "No se reconoció el grupo muscular de ningún ejercicio. Use la plantilla.",
        );
      const r = await api.importExercises(rows);
      setResult({ ...r, unknown });
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo leer el archivo.");
    }
    setBusy(false);
  };

  return (
    <Modal
      title="Importar ejercicios de Excel"
      onClose={result ? onDone : onClose}
    >
      {result ? (
        <div className="flex flex-col gap-4">
          <p>
            Se agregaron <strong>{result.created}</strong>{" "}
            {result.created === 1 ? "ejercicio" : "ejercicios"}.
            {result.skipped > 0 &&
              ` ${result.skipped} ya estaban o no se podían leer.`}
            {result.unknown > 0 &&
              ` ${result.unknown} no tenían un grupo muscular reconocible.`}
          </p>
          <div className="flex justify-end">
            <button className="btn btn-primary" onClick={onDone}>
              Listo
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <p className="m-0 text-ink-2">
            Una fila por ejercicio, con su grupo muscular. Los que ya existan
            con el mismo nombre se omiten.
          </p>
          <button
            className="btn self-start"
            onClick={() => void downloadExerciseTemplate()}
          >
            <Download size={15} aria-hidden />
            Descargar plantilla con ejemplos
          </button>
          <input
            ref={input}
            type="file"
            accept=".xlsx"
            className="sr-only"
            aria-label="Archivo de Excel"
            onChange={(e) => void onFile(e.target.files?.[0])}
          />
          <button
            className="btn btn-primary self-start"
            onClick={() => input.current?.click()}
            disabled={busy}
          >
            <Upload size={15} aria-hidden />
            {busy ? "Importando…" : "Elegir archivo (.xlsx)"}
          </button>
          {error && <p className="m-0 font-bold text-late">{error}</p>}
          <div className="flex justify-end">
            <button className="btn" onClick={onClose}>
              Volver
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}

// ── Vista previa: cómo lo ve la persona en la app ────────────────────────────

const restLabel = (sec: number) =>
  sec < 60
    ? `${sec} s`
    : sec % 60
      ? `${Math.floor(sec / 60)} min ${sec % 60} s`
      : `${sec / 60} min`;

/**
 * Réplica de la pantalla de rutina de la app de Recallyah. Cuando se eligen días de la semana,
 * la app crea una carpeta por cada una, en sus días; cada serie se marca con un círculo.
 */
function AppPreview({ name, blocks }: { name: string; blocks: Block[] }) {
  const [done, setDone] = useState<Record<string, number>>({});
  const [sel, setSel] = useState(0);
  const perDay = blocks.some((b) => b.days.length > 0);
  const cur = perDay
    ? (blocks[Math.min(sel, blocks.length - 1)] ?? blocks[0])
    : null;
  const items = cur ? cur.items : blocks.flatMap((b) => b.items);
  const label = cur
    ? WEEK.filter((d) => cur.days.includes(d.n))
        .map((d) => d.long)
        .join(", ")
    : "";
  const routineName = name.trim() || "Nombre de la rutina";
  // Igual que en la app: el nombre de la carpeta; si no tiene, la rutina con sus días.
  const title =
    cur?.name.trim() ||
    (perDay && blocks.length > 1 && label
      ? `${routineName} · ${label}`
      : routineName);
  const finished = items.filter((it) => (done[it.key] ?? 0) >= it.sets).length;
  return (
    <div className="ap-wrap">
      <p className="ap-cap">
        <Smartphone size={14} aria-hidden />
        Así lo ve la persona en la app
      </p>
      {perDay && blocks.length > 1 && (
        <div
          className="ap-tabs"
          role="tablist"
          aria-label="Carpetas de la rutina"
        >
          {blocks.map((b, i) => (
            <button
              key={b.key}
              role="tab"
              aria-selected={cur === b}
              className="wk-chip"
              aria-pressed={cur === b}
              onClick={() => setSel(i)}
            >
              {b.name.trim() || daysShort(b.days) || `Carpeta ${i + 1}`}
            </button>
          ))}
        </div>
      )}
      <div className="ap-phone">
        <div className="ap-screen">
          <h3 className="ap-title">{title}</h3>
          <p className="ap-day">
            {cur && cur.days.length ? daysText(cur.days) : "Hoy"}
          </p>
          {items.length > 0 && (
            <div className="ap-progress">
              <span>
                {finished} de {items.length} ejercicios
              </span>
              <div>
                <i
                  style={{
                    width: `${Math.round((finished / items.length) * 100)}%`,
                  }}
                />
              </div>
            </div>
          )}
          <ul className="ap-list">
            {items.map((it) => {
              const count = done[it.key] ?? 0;
              return (
                <li
                  key={it.key}
                  className={`ap-step ${count >= it.sets ? "is-done" : ""}`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="ap-name">{it.name}</div>
                    <div className="ap-sum">
                      {it.sets} × {it.reps}
                      {it.restSec ? ` · descanso ${restLabel(it.restSec)}` : ""}
                    </div>
                    {it.note && <div className="ap-note">{it.note}</div>}
                  </div>
                  <div className="ap-sets">
                    {Array.from({ length: it.sets }, (_, i) => (
                      <button
                        key={i}
                        type="button"
                        className={`ap-set ${i + 1 <= count ? "on" : ""}`}
                        aria-label={`Serie ${i + 1}`}
                        onClick={() =>
                          setDone((d) => ({
                            ...d,
                            [it.key]: count === i + 1 ? i : i + 1,
                          }))
                        }
                      >
                        {i + 1 <= count ? <Check size={12} /> : i + 1}
                      </button>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
          {items.length === 0 && (
            <p className="ap-empty">
              Todavía no hay ejercicios en esta rutina.
            </p>
          )}
          {!perDay && blocks.length > 1 && (
            <p className="ap-hint">
              Sin días de la semana, la app junta todos los ejercicios en una
              sola lista.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
