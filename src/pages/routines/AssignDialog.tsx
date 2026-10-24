import { useMemo, useState } from "react";
import * as api from "../../lib/api";
import DateField from "../../components/DateField";
import { Loading, Modal, StatusBadge, useLoad } from "../../components/ui";
import { todayKey } from "../../lib/format";

/**
 * "Asignar": se eligen uno o varios clientes (con "Seleccionar todos"), la fecha de inicio
 * y listo. Cada cliente recibe su propia copia; si ya tiene esta rutina, se avisa antes.
 */
export default function AssignDialog({
  routine,
  onClose,
  onDone,
}: {
  routine: { id: string; name: string };
  onClose: () => void;
  onDone: (n: number) => void;
}) {
  const { data, loading } = useLoad(() => api.members("all"), []);
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [startDate, setStartDate] = useState(todayKey());
  const [dups, setDups] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rows = useMemo(() => {
    const n = q.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
    const list = data ?? [];
    if (!n) return list;
    return list.filter(
      (m) =>
        m.fullName
          .normalize("NFD")
          .replace(/[̀-ͯ]/g, "")
          .toLowerCase()
          .includes(n) || m.email.includes(n),
    );
  }, [data, q]);

  const allPicked = rows.length > 0 && rows.every((m) => picked.has(m.id));
  const toggleAll = () =>
    setPicked((s) => {
      const next = new Set(s);
      for (const m of rows) allPicked ? next.delete(m.id) : next.add(m.id);
      return next;
    });
  const toggle = (id: string) =>
    setPicked((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const submit = async (confirmDuplicates = false) => {
    setBusy(true);
    setError(null);
    try {
      const r = await api.assignRoutine(routine.id, [...picked], {
        startDate,
        confirmDuplicates,
      });
      onDone(r.assigned);
    } catch (e) {
      const d =
        e instanceof api.ApiError ? (e.data as { code?: string } | null) : null;
      if (d?.code === "already-assigned")
        setDups(e instanceof Error ? e.message : "");
      else setError(e instanceof Error ? e.message : "No se pudo asignar.");
      setBusy(false);
    }
  };

  if (dups)
    return (
      <Modal title="Esta rutina ya está asignada" onClose={onClose}>
        <p className="mb-3 font-bold">{dups}</p>
        <p className="mb-5 text-ink-2">
          Si sigue, recibirán otra copia además de la que ya tienen.
        </p>
        {error && <p className="mb-3 font-bold text-late">{error}</p>}
        <div className="flex flex-wrap justify-end gap-3">
          <button className="btn" onClick={() => setDups(null)} disabled={busy}>
            Volver
          </button>
          <button
            className="btn btn-primary"
            onClick={() => void submit(true)}
            disabled={busy}
          >
            {busy ? "Asignando…" : "Asignar de todos modos"}
          </button>
        </div>
      </Modal>
    );

  return (
    <Modal title={`Asignar “${routine.name}”`} onClose={onClose} wide>
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <input
          className="input min-w-[200px] flex-1"
          type="search"
          placeholder="Buscar cliente"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          autoFocus
        />
        <div className="w-64">
          <DateField
            label="Empieza el"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </div>
      </div>
      <div className="mb-2 flex items-center justify-between text-sm">
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={toggleAll}
          disabled={rows.length === 0}
        >
          {allPicked ? "Quitar todos" : "Seleccionar todos"}
        </button>
        <span className="text-ink-2">
          {picked.size} {picked.size === 1 ? "elegido" : "elegidos"}
        </span>
      </div>
      {loading && <Loading />}
      <div className="max-h-[40vh] overflow-auto rounded-2xl border border-line">
        {rows.map((m) => (
          <label
            key={m.id}
            className="flex min-h-[44px] cursor-pointer items-center gap-4 border-t border-line px-4 py-2 first:border-t-0 hover:bg-sunk"
          >
            <input
              type="checkbox"
              className="h-5 w-5 accent-[var(--accent)]"
              checked={picked.has(m.id)}
              onChange={() => toggle(m.id)}
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold">{m.fullName}</span>
              <span className="block truncate text-sm text-ink-2">
                {m.routine ? `Hoy tiene: ${m.routine.name}` : "Sin rutina"}
              </span>
            </span>
            <StatusBadge status={m.status} />
          </label>
        ))}
        {data && rows.length === 0 && (
          <p className="p-5 text-ink-2">No hay clientes con ese nombre.</p>
        )}
      </div>
      <p className="mt-3 text-sm text-ink-2">
        Cada cliente recibe su propia copia, que se puede ajustar sin cambiar la
        de los demás. Si ya tenía otras rutinas, las conserva.
      </p>
      {error && <p className="mt-3 font-bold text-late">{error}</p>}
      <div className="mt-5 flex flex-wrap justify-end gap-3">
        <button className="btn" onClick={onClose} disabled={busy}>
          Cancelar
        </button>
        <button
          className="btn btn-primary"
          onClick={() => void submit(false)}
          disabled={busy || picked.size === 0}
        >
          {busy
            ? "Asignando…"
            : picked.size <= 1
              ? "Asignar a 1 cliente"
              : `Asignar a ${picked.size} clientes`}
        </button>
      </div>
    </Modal>
  );
}
