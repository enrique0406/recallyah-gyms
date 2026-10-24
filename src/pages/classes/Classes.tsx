import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  List,
  Plus,
  Search,
  Settings2,
} from "lucide-react";
import * as api from "../../lib/api";
import type { ClassStatus, GymClassRow } from "../../lib/api";
import {
  Empty,
  ErrorBox,
  Loading,
  PageHeader,
  useLoad,
} from "../../components/ui";
import { useSession } from "../../data/session";
import { useSede } from "../../data/sede";
import { SedeTag } from "../../components/SedeBar";

// Clases que el gimnasio publica a la app (Oscar, 17 oct). La app avisa a las
// personas elegidas y ellas responden; las respuestas se ven en cada clase.
export const STATUS_LABEL: Record<ClassStatus, string> = {
  draft: "Borrador",
  published: "Publicada",
  cancelled: "Cancelada",
};

export const dayText = (iso: string) =>
  new Intl.DateTimeFormat("es", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(iso));
export const timeText = (iso: string) =>
  new Intl.DateTimeFormat("es", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));

const pad = (n: number) => String(n).padStart(2, "0");
/** Día local "AAAA-MM-DD" de una fecha. */
const keyOf = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const MAX_CHIPS = 3;

type View = "calendar" | "list";
type StatusFilter = "all" | ClassStatus;
const STATUS_FILTERS: Array<{ id: StatusFilter; label: string }> = [
  { id: "all", label: "Todas" },
  { id: "published", label: "Publicadas" },
  { id: "draft", label: "Borradores" },
  { id: "cancelled", label: "Canceladas" },
];

const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export default function Classes() {
  const { can } = useSession();
  const [view, setView] = useState<View>(() => {
    try {
      return localStorage.getItem("gym-panel:clases-vista") === "list"
        ? "list"
        : "calendar";
    } catch {
      return "calendar";
    }
  });
  const [status, setStatus] = useState<StatusFilter>("all");
  const [q, setQ] = useState("");
  const pick = (v: View) => {
    setView(v);
    try {
      localStorage.setItem("gym-panel:clases-vista", v);
    } catch {
      /* sin almacenamiento: solo dura esta visita */
    }
  };

  const apply = useMemo(() => {
    const n = norm(q.trim());
    return (list: GymClassRow[]) =>
      list.filter(
        (c) =>
          (status === "all" || c.status === status) &&
          (!n ||
            norm(
              `${c.title} ${c.instructor ?? ""} ${c.location ?? ""}`,
            ).includes(n)),
      );
  }, [q, status]);

  return (
    <>
      <PageHeader
        title="Clases"
        subtitle="Publique una clase y la app avisa a las personas que usted elija. Ellas responden desde el celular."
        action={
          <div className="flex flex-wrap gap-2">
            <Link to="/horario" className="btn">
              <CalendarDays size={16} aria-hidden />
              Horario semanal
            </Link>
            {can("members:write") && (
              <>
                <Link to="/clases/datos" className="btn">
                  <Settings2 size={16} aria-hidden />
                  Datos que pide
                </Link>
                <Link to="/clases/nueva" className="btn btn-primary">
                  <Plus size={16} aria-hidden />
                  Nueva clase
                </Link>
              </>
            )}
          </div>
        }
      />

      <div className="cls-toolbar">
        <div className="cls-seg" role="tablist" aria-label="Vista">
          <button
            role="tab"
            aria-selected={view === "calendar"}
            onClick={() => pick("calendar")}
          >
            <CalendarDays size={17} aria-hidden />
            Calendario
          </button>
          <button
            role="tab"
            aria-selected={view === "list"}
            onClick={() => pick("list")}
          >
            <List size={17} aria-hidden />
            Lista
          </button>
        </div>
        <label className="cls-search">
          <span className="sr-only">Buscar clase</span>
          <Search size={17} aria-hidden />
          <input
            type="search"
            placeholder="Buscar por nombre o instructor"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <div className="cls-filters" role="group" aria-label="Estado">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={status === f.id}
              onClick={() => setStatus(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {view === "calendar" ? (
        <CalendarView apply={apply} canWrite={can("members:write")} />
      ) : (
        <ListView apply={apply} />
      )}
    </>
  );
}

// ── Calendario ───────────────────────────────────────────────────────────────

function CalendarView({
  apply,
  canWrite,
}: {
  apply: (l: GymClassRow[]) => GymClassRow[];
  canWrite: boolean;
}) {
  const nav = useNavigate();
  const { sedeId } = useSede();
  const today = new Date();
  const [month, setMonth] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1),
  );
  const [selected, setSelected] = useState(keyOf(today));

  // Semanas completas (lunes a domingo) que cubren el mes: 5 o 6, sin filas vacías de sobra.
  const start = new Date(
    month.getFullYear(),
    month.getMonth(),
    1 - ((new Date(month.getFullYear(), month.getMonth(), 1).getDay() + 6) % 7),
  );
  const offset =
    (new Date(month.getFullYear(), month.getMonth(), 1).getDay() + 6) % 7;
  const daysInMonth = new Date(
    month.getFullYear(),
    month.getMonth() + 1,
    0,
  ).getDate();
  const total = Math.ceil((offset + daysInMonth) / 7) * 7;
  const cells = Array.from(
    { length: total },
    (_, i) =>
      new Date(start.getFullYear(), start.getMonth(), start.getDate() + i),
  );
  const from = cells[0].toISOString();
  const to = new Date(
    cells[total - 1].getFullYear(),
    cells[total - 1].getMonth(),
    cells[total - 1].getDate() + 1,
  ).toISOString();
  const { data, error, reload } = useLoad(
    () => api.gymClassesRange(from, to, sedeId),
    [from, sedeId],
  );

  const byDay = useMemo(() => {
    const m = new Map<string, GymClassRow[]>();
    for (const c of apply(data ?? [])) {
      const k = keyOf(new Date(c.startsAt));
      m.set(k, [...(m.get(k) ?? []), c]);
    }
    return m;
  }, [data, apply]);

  const go = (delta: number) => {
    const next = new Date(month.getFullYear(), month.getMonth() + delta, 1);
    setMonth(next);
    setSelected(keyOf(next));
  };
  const goToday = () => {
    setMonth(new Date(today.getFullYear(), today.getMonth(), 1));
    setSelected(keyOf(today));
  };
  const title = new Intl.DateTimeFormat("es", {
    month: "long",
    year: "numeric",
  }).format(month);
  const chosen = byDay.get(selected) ?? [];
  const chosenDate = new Date(`${selected}T12:00`);

  return (
    <>
      <div className="mcal-head">
        <h2 className="m-0">
          {title.charAt(0).toUpperCase() + title.slice(1)}
        </h2>
        <div className="flex items-center gap-2">
          <button
            className="mcal-nav"
            onClick={() => go(-1)}
            aria-label="Mes anterior"
          >
            <ChevronLeft size={20} />
          </button>
          <button className="btn btn-sm" onClick={goToday}>
            Hoy
          </button>
          <button
            className="mcal-nav"
            onClick={() => go(1)}
            aria-label="Mes siguiente"
          >
            <ChevronRight size={20} />
          </button>
        </div>
      </div>

      {error && !data && <ErrorBox text={error} onRetry={reload} />}

      <div className="mcal" role="grid" aria-label={title}>
        {WEEKDAYS.map((d) => (
          <div key={d} className="mcal-wd" role="columnheader">
            {d}
          </div>
        ))}
        {cells.map((d) => {
          const k = keyOf(d);
          const list = byDay.get(k) ?? [];
          const out = d.getMonth() !== month.getMonth();
          return (
            <div
              key={k}
              role="gridcell"
              tabIndex={0}
              aria-selected={selected === k}
              aria-label={`${d.getDate()} de ${new Intl.DateTimeFormat("es", { month: "long" }).format(d)}, ${list.length} clases`}
              className={`mcal-day ${out ? "is-out" : ""} ${k === keyOf(today) ? "is-today" : ""} ${selected === k ? "is-sel" : ""}`}
              onClick={() => setSelected(k)}
              onKeyDown={(e) =>
                (e.key === "Enter" || e.key === " ") &&
                (e.preventDefault(), setSelected(k))
              }
            >
              <span className="mcal-num">{d.getDate()}</span>
              <div className="mcal-chips">
                {list.slice(0, MAX_CHIPS).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`mcal-chip is-${c.status}`}
                    title={`${timeText(c.startsAt)} · ${c.title}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      nav(`/clases/${c.id}`);
                    }}
                  >
                    <b>{timeText(c.startsAt)}</b> {c.title}
                  </button>
                ))}
                {list.length > MAX_CHIPS && (
                  <span className="mcal-more">
                    +{list.length - MAX_CHIPS} más
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mcal-legend" aria-hidden>
        <span>
          <i className="is-published" /> Publicada
        </span>
        <span>
          <i className="is-draft" /> Borrador
        </span>
        <span>
          <i className="is-cancelled" /> Cancelada
        </span>
      </div>

      <section className="mt-5" aria-label="Clases del día">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="m-0 first-letter:uppercase">
            {new Intl.DateTimeFormat("es", {
              weekday: "long",
              day: "numeric",
              month: "long",
            }).format(chosenDate)}
          </h2>
          {canWrite && (
            <Link
              to={`/clases/nueva?dia=${selected}`}
              className="btn btn-primary"
            >
              <Plus size={16} aria-hidden />
              Nueva clase este día
            </Link>
          )}
        </div>
        {!data && !error && <Loading />}
        {data && chosen.length === 0 && (
          <div className="panel p-5 text-ink-2">No hay clases este día.</div>
        )}
        {chosen.length > 0 && (
          <div className="panel">
            <ul>
              {chosen.map((c) => (
                <Row
                  key={c.id}
                  c={c}
                  onOpen={() => nav(`/clases/${c.id}`)}
                  showDay={false}
                />
              ))}
            </ul>
          </div>
        )}
      </section>
    </>
  );
}

// ── Lista ────────────────────────────────────────────────────────────────────

function ListView({ apply }: { apply: (l: GymClassRow[]) => GymClassRow[] }) {
  const nav = useNavigate();
  const [scope, setScope] = useState<"upcoming" | "past">("upcoming");
  const { sedeId } = useSede();
  const { data, error, reload } = useLoad(
    () => api.gymClasses(scope, sedeId),
    [scope, sedeId],
  );
  const rows = apply(data ?? []);

  return (
    <>
      <div className="tabs mb-4" role="tablist" aria-label="Clases">
        <button
          role="tab"
          aria-selected={scope === "upcoming"}
          className="tab"
          onClick={() => setScope("upcoming")}
        >
          Próximas
        </button>
        <button
          role="tab"
          aria-selected={scope === "past"}
          className="tab"
          onClick={() => setScope("past")}
        >
          Pasadas
        </button>
      </div>

      {error && !data && <ErrorBox text={error} onRetry={reload} />}
      {!data && !error && <Loading />}
      {data && rows.length === 0 && (
        <Empty
          title={
            data.length > 0
              ? "Ninguna clase coincide"
              : scope === "upcoming"
                ? "No hay clases próximas"
                : "No hay clases pasadas"
          }
        >
          {data.length > 0
            ? "Pruebe con otro estado o búsqueda."
            : scope === "upcoming"
              ? "Cree la primera con “Nueva clase”. Se guarda como borrador hasta que usted la publique."
              : "Aquí quedan las clases que ya pasaron, con sus respuestas."}
        </Empty>
      )}
      {rows.length > 0 && (
        <section className="panel" aria-label="Lista de clases">
          <ul>
            {rows.map((c) => (
              <Row
                key={c.id}
                c={c}
                onOpen={() => nav(`/clases/${c.id}`)}
                showDay
              />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function Row({
  c,
  onOpen,
  showDay,
}: {
  c: GymClassRow;
  onOpen: () => void;
  showDay: boolean;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full flex-wrap items-center gap-4 border-b border-line px-4 py-3 text-left last:border-b-0 hover:bg-sunk"
      >
        <div className="w-[78px] shrink-0 text-center">
          <div className="text-lg font-bold leading-tight">
            {timeText(c.startsAt)}
          </div>
          <div className="text-xs text-ink-2">{c.durationMin} min</div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 font-bold">
            {c.title}
            <SedeTag id={c.branchId} />
          </div>
          <div className="truncate text-sm text-ink-2">
            {showDay && (
              <span className="capitalize">{dayText(c.startsAt)}</span>
            )}
            {c.instructor ? `${showDay ? " · " : ""}${c.instructor}` : ""}
            {c.location ? ` · ${c.location}` : ""}
            {c.capacity ? ` · ${c.capacity} cupos` : ""}
          </div>
        </div>
        {c.status === "published" && (
          <div className="text-sm text-ink-2">
            <strong className="text-ink">{c.going}</strong> se apuntan
            {c.capacity ? ` de ${c.capacity}` : ""} · {c.declined} no van ·{" "}
            {c.pending} sin responder
          </div>
        )}
        <span
          className={`chip ${c.status === "cancelled" ? "opacity-60" : ""}`}
        >
          {STATUS_LABEL[c.status]}
        </span>
      </button>
    </li>
  );
}
