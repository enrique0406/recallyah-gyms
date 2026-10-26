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
  Copy,
  Download,
  MessageSquare,
  Plus,
  Search,
  Smartphone,
  Minus,
  Trash2,
  Upload,
} from "lucide-react";
import * as api from "../../lib/api";
import { useSede } from "../../data/sede";
import { SedeSelect } from "../../components/SedeBar";
import type { Exercise, MuscleGroup } from "../../lib/api";
import { useToast } from "../../components/toast";
import { Confirm, ErrorBox, Loading, Modal, TextField } from "../../components/ui";
import { MUSCLES, MUSCLE_LABEL } from "../../lib/format";
import { WEEK, daysShort, daysText } from "../../lib/week";
import AssignDialog from "./AssignDialog";

// ─────────────────────────────────────────────────────────────────────────────
// CONSTRUCTOR DE RUTINAS — una sola columna, sin arrastrar:
//   una rutina son una o varias CARPETAS (como las ve el cliente en la app): cada una lleva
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

export default function RoutineEditor() {
  const { id = "nueva" } = useParams();
  const [params] = useSearchParams();
  const memberId = params.get("miembro");
  const isNew = id === "nueva";
  const nav = useNavigate();
  const toast = useToast();

  const { sedeId, multi, branches: sedes } = useSede();
  const [name, setName] = useState("");
  const [branchId, setBranchId] = useState<string>(isNew ? (sedeId ?? "") : "");
  const [confirmSede, setConfirmSede] = useState(false);
  const [blocks, setBlocks] = useState<Block[] | null>(
    isNew ? [{ key: newKey(), name: "", days: [], items: [] }] : null,
  );
  const [library, setLibrary] = useState<Exercise[] | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [assigning, setAssigning] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [picking, setPicking] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    api
      .exercises()
      .then(setLibrary)
      .catch((e) => setLoadError(e.message));
    if (isNew) return;
    api
      .routine(id)
      .then((r) => {
        setName(r.name);
        setBranchId(r.branchId ?? "");
        setBlocks(
          r.blocks.map((b) => ({
            key: newKey(),
            name: b.name,
            days: b.days ?? [],
            items: b.exercises.map((e) => ({
              ...e,
              key: newKey(),
              note: e.note ?? "",
            })),
          })),
        );
      })
      .catch((e) => setLoadError(e.message));
  }, [id, isNew]);

  // Aviso si se va con cambios sin guardar.
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const update = (fn: (b: Block[]) => Block[]) => {
    setBlocks((cur) => (cur ? fn(cur) : cur));
    setDirty(true);
  };

  if (loadError) return <ErrorBox text={loadError} />;
  if (!blocks || !library) return <Loading />;

  const patchBlock = (key: string, fn: (b: Block) => Block) =>
    update((bs) => bs.map((b) => (b.key === key ? fn(b) : b)));
  const patchItem = (blockKey: string, key: string, patch: Partial<Item>) =>
    patchBlock(blockKey, (b) => ({
      ...b,
      items: b.items.map((it) => (it.key === key ? { ...it, ...patch } : it)),
    }));
  const addTo = (blockKey: string, ex: Exercise) =>
    patchBlock(blockKey, (b) => ({
      ...b,
      items: [...b.items, fromExercise(ex)],
    }));

  const removeItem = (blockKey: string, key: string) => {
    const before = blocks;
    patchBlock(blockKey, (b) => ({
      ...b,
      items: b.items.filter((it) => it.key !== key),
    }));
    toast.show("Ejercicio quitado.", { undo: () => setBlocks(before) });
  };

  const addBlock = () =>
    update((bs) => [...bs, { key: newKey(), name: "", days: [], items: [] }]);

  const duplicateBlock = (key: string) =>
    update((bs) => {
      const i = bs.findIndex((b) => b.key === key);
      const src = bs[i];
      const copy: Block = {
        key: newKey(),
        name: src.name,
        days: [],
        items: src.items.map((it) => ({ ...it, key: newKey() })),
      };
      const next = [...bs];
      next.splice(i + 1, 0, copy);
      return next;
    });

  const removeBlock = (key: string) => {
    const before = blocks;
    update((bs) => bs.filter((b) => b.key !== key));
    toast.show("Carpeta eliminada.", { undo: () => setBlocks(before) });
  };

  // ── Guardar ────────────────────────────────────────────────────────────────

  const save = () => {
    if (isNew && multi && !confirmSede) return setConfirmSede(true);
    void doSave();
  };

  const doSave = async () => {
    setSaveError(null);
    if (!name.trim() || name.trim().length < 2)
      return setSaveError("Póngale un nombre a la rutina.");
    const body = {
      name: name.trim(),
      branchId: branchId || null,
      blocks: blocks.map((b) => ({
        name: b.name.trim(),
        days: b.days,
        exercises: b.items.map((it) => ({ ...it, note: it.note || null })),
      })),
    };
    setSaving(true);
    try {
      if (isNew) {
        const r = await api.createRoutine(body);
        setDirty(false);
        toast.show("Rutina guardada.");
        nav(`/rutinas/${r.id}`, { replace: true });
      } else {
        await api.saveRoutine(id, body);
        setDirty(false);
        toast.show(
          memberId
            ? "Rutina del cliente guardada. Ya la ve en la app."
            : "Rutina guardada.",
        );
      }
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setSaving(false);
    }
  };

  const back = memberId ? `/miembros/${memberId}?tab=rutina` : "/rutinas";
  const pickBlock = blocks.find((b) => b.key === picking) ?? null;

  return (
    <div className="mx-auto max-w-4xl xl:max-w-6xl">
      {confirmSede && (
        <Modal title="Confirme el gimnasio" onClose={() => setConfirmSede(false)}>
          <p className="mb-6 text-ink-2">
            Va a crear esta rutina en{" "}
            <strong>{branchId ? sedes.find((b) => b.id === branchId)?.name ?? "ese gimnasio" : "Todos los gimnasios"}</strong>. ¿Es correcto?
          </p>
          {saveError && <p className="mb-4 font-bold text-late">{saveError}</p>}
          <div className="flex flex-wrap justify-end gap-3">
            <button className="btn" onClick={() => setConfirmSede(false)} disabled={saving}>
              Cancelar
            </button>
            <button className="btn btn-primary" onClick={doSave} disabled={saving}>
              {saving ? "Guardando…" : "Sí, crear aquí"}
            </button>
          </div>
        </Modal>
      )}
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-[min(100%,320px)] flex-1 flex-col gap-2">
          <Link
            to={back}
            className="btn btn-ghost btn-sm -ml-3 self-start"
            onClick={(e) => {
              if (dirty) {
                e.preventDefault();
                setLeaving(true);
              }
            }}
          >
            <ArrowLeft size={14} aria-hidden />
            {memberId ? "Volver al cliente" : "Rutinas"}
          </Link>
          <h1 className="text-2xl font-bold">
            {memberId
              ? "Rutina del cliente"
              : isNew
                ? "Nueva rutina"
                : "Editar rutina"}
          </h1>
          <p className="m-0 max-w-xl text-ink-2">
            Una rutina tiene una o varias carpetas, por ejemplo “Brazo” o
            “Pierna”. Cada carpeta lleva sus días de la semana y sus ejercicios,
            y el cliente la ve así en su app<span className="max-xl:hidden"> (a la derecha)</span>.
          </p>
          <label className="field max-w-xl">
            <span>Nombre de la rutina</span>
            <input
              className="input"
              placeholder="Ej.: Principiante 3 días"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setDirty(true);
              }}
              autoFocus={isNew}
            />
          </label>
          {!memberId && (
            <div className="max-w-xs">
              <SedeSelect
                value={branchId}
                onChange={(v) => {
                  setBranchId(v);
                  setDirty(true);
                }}
              />
            </div>
          )}
          {memberId && (
            <p className="text-ink-2">
              Está editando la rutina de un solo cliente. La plantilla original
              no cambia.
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {!isNew && !memberId && !dirty && (
            <button className="btn" onClick={() => setAssigning({ id, name })}>
              Asignar a cliente
            </button>
          )}
          <button className="btn xl:hidden" onClick={() => setPreviewing(true)}>
            <Smartphone size={15} aria-hidden />
            Ver en la app
          </button>
          <button className="btn btn-primary" onClick={save} disabled={saving}>
            {saving
              ? "Guardando…"
              : dirty || isNew
                ? "Guardar rutina"
                : "Guardado"}
          </button>
        </div>
      </div>
      {saveError && (
        <p className="mb-4 font-bold text-late" role="alert">
          {saveError}
        </p>
      )}

      <p className="rt-week">
        {(() => {
          const all = [...new Set(blocks.flatMap((b) => b.days))];
          return all.length
            ? `Esta rutina se hace ${all.length === 1 ? "1 día" : `${all.length} días`} a la semana: ${daysText(all).toLowerCase()}.`
            : "Elija en cada carpeta los días de la semana en que se hace.";
        })()}
      </p>
      <div className="rt-layout">
        <section aria-label="La rutina" className="flex flex-col gap-4">
          {blocks.map((b, i) => (
            <article key={b.key} className="panel rt-day">
              <header className="rt-day-top">
                <label className="rt-folder-name">
                  <span className="sr-only">Nombre de la carpeta {i + 1}</span>
                  <input
                    value={b.name}
                    maxLength={60}
                    placeholder={`Carpeta ${i + 1} · ponle nombre (ej.: Pecho)`}
                    onChange={(e) =>
                      patchBlock(b.key, (x) => ({ ...x, name: e.target.value }))
                    }
                  />
                </label>
                <span className="rt-folder-tools">
                  <button
                    type="button"
                    className="rt-icon"
                    onClick={() => update((bs) => move(bs, i, i - 1))}
                    disabled={i === 0}
                    aria-label="Subir carpeta"
                    title="Subir"
                  >
                    <ArrowUp size={18} aria-hidden />
                  </button>
                  <button
                    type="button"
                    className="rt-icon"
                    onClick={() => update((bs) => move(bs, i, i + 1))}
                    disabled={i === blocks.length - 1}
                    aria-label="Bajar carpeta"
                    title="Bajar"
                  >
                    <ArrowDown size={18} aria-hidden />
                  </button>
                  <button
                    type="button"
                    className="rt-icon rt-icon-accent"
                    onClick={() => duplicateBlock(b.key)}
                    aria-label="Copiar carpeta"
                    title="Copiar"
                  >
                    <Copy size={18} aria-hidden />
                  </button>
                  <button
                    type="button"
                    className="rt-icon rt-icon-danger"
                    onClick={() => removeBlock(b.key)}
                    aria-label="Eliminar carpeta"
                    title="Eliminar"
                  >
                    <Trash2 size={18} aria-hidden />
                  </button>
                </span>
              </header>

              {!b.name.trim() && (
                <div
                  className="rt-suggest"
                  role="group"
                  aria-label="Nombres sugeridos"
                >
                  {[
                    "Pecho",
                    "Espalda",
                    "Pierna",
                    "Hombro",
                    "Brazo",
                    "Abdomen",
                    "Cardio",
                    "Cuerpo completo",
                  ].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() =>
                        patchBlock(b.key, (x) => ({ ...x, name: n }))
                      }
                    >
                      {n}
                    </button>
                  ))}
                </div>
              )}

              <div className="rt-label">Días de la semana</div>
              <div
                className="wk-chips"
                role="group"
                aria-label="Días de la semana"
              >
                {WEEK.map((d) => (
                  <button
                    key={d.n}
                    type="button"
                    className="wk-chip"
                    aria-pressed={b.days.includes(d.n)}
                    aria-label={d.long}
                    onClick={() =>
                      patchBlock(b.key, (x) => ({
                        ...x,
                        days: x.days.includes(d.n)
                          ? x.days.filter((n) => n !== d.n)
                          : [...x.days, d.n],
                      }))
                    }
                  >
                    {d.short}
                  </button>
                ))}
              </div>

              <div className="rt-label">
                Ejercicios
                {b.items.length > 0 && (
                  <span className="rt-label-count">{b.items.length}</span>
                )}
              </div>
              {b.items.length === 0 ? (
                <p className="rt-empty">
                  Sin ejercicios todavía. Agregue el primero abajo.
                </p>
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
                        patchBlock(b.key, (x) => ({
                          ...x,
                          items: move(x.items, n, n + d),
                        }))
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
          <button className="btn btn-primary self-start" onClick={addBlock}>
            <Plus size={14} aria-hidden />
            Agregar otra carpeta
          </button>
        </section>
        <aside
          className="rt-preview max-xl:hidden"
          aria-label="Así se ve en la app"
        >
          <AppPreview name={name} blocks={blocks} />
        </aside>
      </div>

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
          Si sale ahora, se pierden los cambios que hizo en esta rutina. ¿Quiere
          salir igual?
        </Confirm>
      )}

      {pickBlock && (
        <ExercisePicker
          block={pickBlock}
          library={library}
          setLibrary={setLibrary}
          onAdd={(e) => addTo(pickBlock.key, e)}
          onClose={() => setPicking(null)}
        />
      )}

      {assigning && (
        <AssignDialog
          routine={assigning}
          onClose={() => setAssigning(null)}
          onDone={(n) => {
            setAssigning(null);
            toast.show(
              `Rutina asignada a ${n} ${n === 1 ? "persona" : "personas"}.`,
            );
          }}
        />
      )}
    </div>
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
  return (
    <div className="rt-item">
      <div className="rt-item-top">
        <span className="min-w-0">
          <span className="block truncate text-[1.02rem] font-bold">
            {item.name}
          </span>
          <span className="rt-muscle">{MUSCLE_LABEL[item.muscleGroup]}</span>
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
          placeholder="Nota para el cliente (ej.: bajar lento)"
          value={item.note}
          onChange={(e) => onChange({ note: e.target.value })}
        />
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
  library,
  setLibrary,
  onAdd,
  onClose,
}: {
  block: Block;
  library: Exercise[];
  setLibrary: (fn: (l: Exercise[] | null) => Exercise[] | null) => void;
  onAdd: (e: Exercise) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const [muscle, setMuscle] = useState<MuscleGroup | null>(null);
  const [mode, setMode] = useState<"list" | "new" | "import">("list");
  const toast = useToast();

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
        (!muscle || e.muscleGroup === muscle) &&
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
          {MUSCLES.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={muscle === m}
              onClick={() => setMuscle(muscle === m ? null : m)}
            >
              {MUSCLE_LABEL[m]}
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
              No hay ejercicios con ese nombre. Puede crearlo con el botón de
              abajo.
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
  const [muscle, setMuscle] = useState<MuscleGroup>(initialMuscle);
  const [url, setUrl] = useState("");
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
            {MUSCLES.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={muscle === m}
                onClick={() => setMuscle(m)}
              >
                {MUSCLE_LABEL[m]}
              </button>
            ))}
          </div>
        </div>
        <TextField
          label="Foto o video (opcional)"
          type="url"
          placeholder="https://…"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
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

// ── Vista previa: cómo lo ve el cliente en la app ────────────────────────────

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
        Así lo ve el cliente en la app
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
