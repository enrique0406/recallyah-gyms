import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Download,
  FileSpreadsheet,
  Plus,
  Search,
  Smartphone,
} from "lucide-react";
import * as api from "../../lib/api";
import type { InbodyRow, JoinRequest, MemberFilter, MemberRow } from "../../lib/api";
import { useSession } from "../../data/session";
import { useSede } from "../../data/sede";
import { useToast } from "../../components/toast";
import MemberSearch from "../../components/MemberSearch";
import {
  Confirm,
  Empty,
  ErrorBox,
  Modal,
  PageHeader,
  SkeletonList,
  StatusBadge,
  useLoad,
} from "../../components/ui";
import { dueText, longDate } from "../../lib/format";
import { exportClients } from "../../lib/excel";

type Tab = MemberFilter | "requests" | "inbody" | "pareja" | "familiar";

// Lo de todos los días, a la vista. Lo demás aparece solo cuando hace falta.
const MAIN: Array<{ id: Tab; label: string }> = [
  { id: "all", label: "Todos" },
  { id: "ok", label: "Al día" },
  { id: "overdue", label: "Vencidos" },
  { id: "requests", label: "Solicitudes" },
  { id: "inbody", label: "InBody" },
  { id: "left", label: "Ex clientes" },
];
const EXTRA: Partial<Record<Tab, string>> = {
  soon: "Por vencer",
  noroutine: "Sin rutina",
  review: "Por revisar",
};

export default function Members() {
  const { can } = useSession();
  const { sedeId, multi, branches } = useSede();
  const sede = branches.find((b) => b.id === sedeId) ?? null;
  const [params, setParams] = useSearchParams();
  const filter = (params.get("filtro") as Tab) || "all";
  const requests = filter === "requests";
  const inbody = filter === "inbody";
  // Filtro por tipo de membresía (pareja / familiar): se resuelve en el cliente
  // sobre la lista "Todos", porque el servidor filtra por estado de cobro, no por tipo.
  const kindFilter = filter === "pareja" || filter === "familiar" ? filter : null;
  // ?buscar=Nombre llega desde el "Más info" del Inicio.
  const [q, setQ] = useState(() => params.get("buscar") ?? "");
  const [debounced, setDebounced] = useState(q);
  const [confirmExport, setConfirmExport] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q), 220);
    return () => clearTimeout(t);
  }, [q]);

  const { data, error, loading, reload } = useLoad(
    () =>
      requests || inbody
        ? Promise.resolve([])
        : api.members(kindFilter ? "all" : (filter as MemberFilter), debounced, sedeId),
    [filter, debounced, sedeId],
  );
  // Qué planes de pareja / familiar existen, para mostrar (o no) esas pestañas.
  const { data: plans } = useLoad(api.plans, []);
  const hasKind = (k: "pareja" | "familiar") => (plans ?? []).some((p) => p.active && p.kind === k);
  // Lo que se ve: si hay filtro por tipo, se recorta la lista "Todos" por el tipo de plan.
  const list = kindFilter && data ? data.filter((m) => m.plan?.kind === kindFilter) : data;
  // Contadores de las pestañas que piden atención.
  const { data: join, reload: reloadJoin } = useLoad(
    () => api.joinSummary(),
    [],
  );
  const { data: home } = useLoad(() => api.home(sedeId), [sedeId]);
  const canIb = can("measurements");
  const { data: ib } = useLoad(
    () => (canIb ? api.inbodyOverview(sedeId) : Promise.resolve(null)),
    [sedeId, canIb],
  );
  const tabs = [
    ...MAIN.filter(
      (t) =>
        t.id !== "inbody" ||
        (canIb && (ib?.summary.total ?? 0) > 0) ||
        filter === "inbody",
    ),
    ...(Object.keys(EXTRA) as Tab[])
      .filter(
        (id) => id === filter || (id === "review" && (home?.toReview ?? 0) > 0),
      )
      .map((id) => ({ id, label: EXTRA[id]! })),
    ...([
      ["pareja", "En pareja"],
      ["familiar", "Familiar"],
    ] as Array<["pareja" | "familiar", string]>)
      .filter(([id]) => id === filter || hasKind(id))
      .map(([id, label]) => ({ id: id as Tab, label })),
  ];
  const badge = (id: Tab) =>
    id === "requests"
      ? join?.pending
      : id === "review"
        ? home?.toReview
        : id === "inbody"
          ? ib?.summary.due
          : 0;

  const toast = useToast();
  const doExport = () => {
    setConfirmExport(false);
    if (!list) return;
    // Los "por revisar" aún no son clientes confirmados: no van en el export.
    const ready = list.filter((m) => !m.reviewNotes);
    const skipped = list.length - ready.length;
    if (ready.length === 0) {
      toast.show("No hay clientes confirmados para exportar. Confirme primero los “por revisar”.");
      return;
    }
    void exportClients(ready, sede, new Date().toISOString().slice(0, 10));
    if (skipped > 0) {
      toast.show(`Se exportaron ${ready.length}. ${skipped} “por revisar” quedaron fuera hasta confirmarlos.`);
    }
  };

  return (
    <>
      {confirmExport && (
        <Modal title="Confirme el gimnasio" onClose={() => setConfirmExport(false)}>
          <p className="mb-6 text-ink-2">
            Va a exportar a <strong>{sede?.name ?? "Todos los gimnasios"}</strong>. ¿Es correcto?
          </p>
          <div className="flex flex-wrap justify-end gap-3">
            <button className="btn" onClick={() => setConfirmExport(false)}>
              Cancelar
            </button>
            <button className="btn btn-primary" onClick={doExport}>
              Sí, exportar
            </button>
          </div>
        </Modal>
      )}
      <PageHeader
        title="Clientes"
        subtitle={
          requests || inbody
            ? undefined
            : list
              ? `${list.length} ${list.length === 1 ? "cliente" : "clientes"} en esta lista`
              : undefined
        }
        action={
          can("members:read") && (
            <div className="flex flex-wrap gap-3">
              <button
                className="btn"
                disabled={requests || inbody || !list || list.length === 0}
                onClick={() => (multi ? setConfirmExport(true) : doExport())}
              >
                <Download size={18} aria-hidden />
                Exportar a Excel
              </button>
              {can("members:write") && (
                <>
                  <Link to="/miembros/importar" className="btn">
                    <FileSpreadsheet size={18} aria-hidden />
                    Importar de Excel
                  </Link>
                  <Link to="/miembros/nuevo" className="btn btn-primary">
                    <Plus size={18} aria-hidden />
                    Agregar cliente
                  </Link>
                </>
              )}
            </div>
          )
        }
      />

      <div className="mb-6 flex flex-col gap-4">
        {!requests && !inbody && (
          <label className="relative block max-w-xl">
            <span className="sr-only">Buscar</span>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-2"
              size={16}
              aria-hidden
            />
            <input
              className="input !pl-10"
              placeholder="Buscar por nombre, correo o teléfono"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              type="search"
            />
          </label>
        )}
        <div className="tabs" role="tablist" aria-label="Filtrar clientes">
          {tabs.map((f) => (
            <button
              key={f.id}
              role="tab"
              aria-selected={filter === f.id}
              className="tab"
              onClick={() =>
                setParams(f.id === "all" ? {} : { filtro: f.id }, {
                  replace: true,
                })
              }
            >
              {f.label}
              {!!badge(f.id) && (
                <span className="tab-count">{badge(f.id)}</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {requests && <Requests onChange={reloadJoin} />}
      {inbody && <Inbody />}

      {!requests && !inbody && loading && !data && <SkeletonList />}
      {!requests && !inbody && error && (
        <ErrorBox text={error} onRetry={reload} />
      )}

      {!requests && !inbody && list && list.length === 0 && (
        <Empty
          title={
            debounced
              ? `Nadie coincide con “${debounced}”`
              : "No hay clientes en esta lista"
          }
        >
          {filter === "all" && !debounced
            ? "Agregue el primer cliente con el botón de arriba."
            : "Pruebe con otro filtro o búsqueda."}
        </Empty>
      )}

      {!requests && !inbody && list && list.length > 0 && (
        <div
          className="panel overflow-hidden"
          role="list"
          style={
            {
              "--cols": multi
                ? "minmax(0,1.8fr) minmax(0,1fr) minmax(0,1.1fr) minmax(0,1.2fr) minmax(0,1.1fr) 56px"
                : "minmax(0,1.8fr) minmax(0,1.1fr) minmax(0,1.2fr) minmax(0,1.1fr) 56px",
            } as CSSProperties
          }
        >
          <div className="clients-row clients-head max-md:hidden">
            <span>Nombre</span>
            {multi && <span>Gimnasio</span>}
            <span>Plan</span>
            <span>Mensualidad</span>
            <span>Rutina</span>
            <span>App</span>
          </div>
          {list.map((m) => (
            <Link
              key={m.id}
              to={`/miembros/${m.id}`}
              role="listitem"
              className="row-link clients-row"
            >
              <span className="min-w-0">
                <span className="block truncate text-base font-bold">
                  {m.fullName}
                </span>
                <span className="block truncate text-sm text-ink-2">
                  {m.phone || m.email || "Sin correo"}
                </span>
                {m.reviewNotes && (
                  <span className="review-tag">Por revisar</span>
                )}
              </span>
              {multi && (
                <span className="truncate max-md:hidden">
                  {m.branch?.name ?? <span className="text-ink-3">—</span>}
                </span>
              )}
              <span className="truncate max-md:hidden">
                {m.plan?.name ?? <span className="text-ink-3">Sin plan</span>}
              </span>
              <span className="flex flex-col items-start gap-1">
                <StatusBadge status={m.status} />
                <span className="text-sm text-ink-2">
                  {m.leaveDate
                    ? `Baja el ${longDate(m.leaveDate)}`
                    : dueText(m.dueDate)}
                </span>
              </span>
              <span
                className={`max-md:hidden ${m.routine ? "truncate" : "truncate text-ink-3"}`}
              >
                {m.routine?.name ?? "Sin rutina"}
              </span>
              <span
                className={`flex items-center gap-1.5 text-sm font-bold max-md:hidden ${m.usesApp ? "text-ok" : "text-ink-3"}`}
                title={m.usesApp ? "Ya usa la app" : "Todavía no usa la app"}
              >
                <Smartphone size={15} aria-hidden />
                {m.usesApp ? "Sí" : "No"}
              </span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}

/** Personas que escribieron desde la app con un correo que no es de un cliente: se aceptan o se rechazan. */
function Requests({ onChange }: { onChange: () => void }) {
  const toast = useToast();
  const { data, error, loading, reload } = useLoad(
    () => api.joinRequests("pending"),
    [],
  );
  const [busy, setBusy] = useState<string | null>(null);
  /** Fila donde se abrió "¿Ya es cliente?" para vincular en vez de crear uno nuevo. */
  const [linking, setLinking] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<JoinRequest | null>(null);

  const decide = async (r: JoinRequest, accept: boolean, memberId?: string) => {
    setBusy(r.id);
    try {
      await (accept ? api.approveJoin(r.id, memberId) : api.rejectJoin(r.id));
      toast.show(
        accept
          ? `${r.name || r.email} ahora es cliente.`
          : "Solicitud rechazada.",
      );
      setLinking(null);
      reload();
      onChange();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : "No se pudo completar.");
    }
    setBusy(null);
  };

  if (loading && !data) return <SkeletonList rows={5} />;
  if (error) return <ErrorBox text={error} onRetry={reload} />;
  if (!data || data.length === 0)
    return (
      <Empty title="No hay solicitudes pendientes">
        Aquí aparecen quienes piden entrar desde la app con un correo que no
        está en su lista de clientes.
      </Empty>
    );

  return (
    <>
      <p className="mb-4 max-w-prose text-ink-2">
        La app no reconoció estos correos como clientes. Si los acepta, pasan a
        su lista de clientes.
      </p>
      <div className="panel overflow-hidden" role="list">
        {data.map((r) => (
          <div key={r.id} role="listitem" className="req-row-wrap">
            <div className="req-row">
              <span className="min-w-0">
                <span className="block truncate text-base font-bold">
                  {r.name || r.email}
                </span>
                <span className="block truncate text-sm text-ink-2">
                  {r.name ? r.email : ""}
                  {r.objetivo ? `${r.name ? " · " : ""}${r.objetivo}` : ""}
                </span>
                {r.rutinas && <span className="review-tag">Pide rutinas</span>}
              </span>
              <span className="text-sm text-ink-2 max-md:hidden">
                {longDate(r.createdAt.slice(0, 10))}
              </span>
              <span className="flex flex-wrap items-center gap-2">
                <button
                  className="btn-link text-xs"
                  disabled={busy === r.id}
                  onClick={() => setLinking(linking === r.id ? null : r.id)}
                >
                  {linking === r.id ? "Cancelar" : "¿Ya es cliente?"}
                </button>
                <button
                  className="btn"
                  disabled={busy === r.id}
                  onClick={() => setRejecting(r)}
                >
                  Rechazar
                </button>
                <button
                  className="btn btn-primary"
                  disabled={busy === r.id}
                  onClick={() => void decide(r, true)}
                >
                  Aceptar (crear cliente nuevo)
                </button>
              </span>
            </div>
            {linking === r.id && (
              <div className="req-link-pick">
                <p className="mb-2 text-sm text-ink-2">
                  Busque y elija el cliente que ya tiene cargado: su correo pasará a ser {r.email}.
                </p>
                <MemberSearch
                  onPick={(m: MemberRow) => void decide(r, true, m.id)}
                />
              </div>
            )}
          </div>
        ))}
      </div>
      {rejecting && (
        <Confirm
          title={`¿Rechazar a ${rejecting.name || rejecting.email}?`}
          confirmLabel="Rechazar solicitud"
          danger
          onClose={() => setRejecting(null)}
          onConfirm={async () => {
            await decide(rejecting, false);
            setRejecting(null);
          }}
        >
          No se agrega a su lista de clientes. Si vuelve a pedir entrar desde la app, aparecerá otra vez aquí.
        </Confirm>
      )}
    </>
  );
}

const signed = (n: number | null, unit: string) =>
  n === null ? "—" : `${n > 0 ? "+" : ""}${n.toLocaleString("es")}${unit}`;

/** Clientes con InBody: quién está al día con su medición y cómo van. */
function Inbody() {
  const { sedeId } = useSede();
  const { data, error, loading, reload } = useLoad(
    () => api.inbodyOverview(sedeId),
    [sedeId],
  );
  if (loading && !data) return <SkeletonList rows={5} />;
  if (error || !data)
    return <ErrorBox text={error ?? "No se pudo cargar."} onRetry={reload} />;
  const { summary: s, rows } = data;
  if (rows.length === 0)
    return (
      <Empty title="Todavía no hay clientes con InBody">
        Al agregar o editar un cliente, marque que se hace mediciones InBody y
        aquí verá su avance.
      </Empty>
    );
  const stats: Array<[string, string, string?]> = [
    ["Con InBody", String(s.total)],
    ["Al día", String(s.ok)],
    [
      "Les toca medirse",
      String(s.due + s.never),
      s.due + s.never > 0 ? "warn" : undefined,
    ],
    [
      "Grasa promedio",
      signed(s.avgFatChange, " %"),
      "Cambio entre su primera y su última medición",
    ],
    [
      "Músculo promedio",
      signed(s.avgMuscleChange, " kg"),
      "Cambio entre su primera y su última medición",
    ],
    [
      "Van mejorando",
      s.tracked ? `${s.improved} de ${s.tracked}` : "—",
      "Bajaron grasa o subieron músculo",
    ],
  ];
  return (
    <>
      <div className="ib-stats">
        {stats.map(([label, value, note]) => (
          <div key={label} className="ib-stat">
            <span>{label}</span>
            <strong className={note === "warn" ? "text-late" : ""}>
              {value}
            </strong>
            {note && note !== "warn" && <small>{note}</small>}
          </div>
        ))}
      </div>
      <div className="panel overflow-hidden" role="list">
        {rows.map((r: InbodyRow) => (
          <Link
            key={r.id}
            to={`/miembros/${r.id}`}
            role="listitem"
            className="row-link ib-row"
          >
            <span className="min-w-0">
              <span className="block truncate text-base font-bold">
                {r.fullName}
              </span>
              <span className="block truncate text-sm text-ink-2">
                {r.goal ?? "Sin objetivo"}
              </span>
            </span>
            <span className="text-sm max-md:hidden">
              {r.last ? (
                <>
                  <span className="block font-bold">
                    {[
                      r.last.weightKg && `${r.last.weightKg} kg`,
                      r.last.bodyFatPct && `${r.last.bodyFatPct} % grasa`,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "Sin datos"}
                  </span>
                  <span className="text-ink-2">
                    Medido el {longDate(r.last.date)}
                  </span>
                </>
              ) : (
                <span className="text-ink-3">Sin mediciones</span>
              )}
            </span>
            <span className="text-sm max-md:hidden">
              <span className="block">Grasa {signed(r.fatChange, " %")}</span>
              <span className="text-ink-2">
                Músculo {signed(r.muscleChange, " kg")}
              </span>
            </span>
            <span className={`ib-pill ib-${r.status}`}>
              {r.status === "ok"
                ? `Próxima ${longDate(r.nextDate)}`
                : r.status === "never"
                  ? "Primera medición"
                  : "Le toca medirse"}
            </span>
          </Link>
        ))}
      </div>
    </>
  );
}
