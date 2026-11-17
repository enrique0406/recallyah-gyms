import { useState } from "react";
import { Link } from "react-router-dom";
import { Pencil, Plus } from "lucide-react";
import * as api from "../../lib/api";
import { useToast } from "../../components/toast";
import {
  Confirm,
  ErrorBox,
  SkeletonCards,
  Modal,
  useLoad,
} from "../../components/ui";
import RoutineView from "../routines/RoutineView";
import { longDate } from "../../lib/format";

export default function RoutineTab({
  memberId,
  onChange,
}: {
  memberId: string;
  onChange: () => void;
}) {
  const toast = useToast();
  const { data, error, loading, reload } = useLoad(
    () => api.memberRoutines(memberId),
    [memberId],
  );
  const [picking, setPicking] = useState(false);
  const [askRemove, setAskRemove] = useState<api.MemberRoutine | null>(null);
  const [dup, setDup] = useState<api.RoutineSummary | null>(null);

  const refresh = () => {
    reload();
    onChange();
  };
  const assign = async (t: api.RoutineSummary, confirmDuplicates = false) => {
    await api.assignRoutine(t.id, [memberId], { confirmDuplicates });
    toast.show(`Rutina “${t.name}” asignada.`);
    setPicking(false);
    setDup(null);
    refresh();
  };

  if (loading && data === null) return <SkeletonCards count={2} />;
  if (error) return <ErrorBox text={error} onRetry={reload} />;

  return (
    <div className="flex flex-col gap-6">
      {data && data.length > 0 ? (
        <>
          <section className="panel flex flex-wrap items-center justify-between gap-4 p-6">
            <div>
              <h2>
                {data.length === 1 ? "Su rutina" : `Sus ${data.length} rutinas`}
              </h2>
              <p className="mt-1 text-ink-2">
                Las ve en su app. Cada una es una copia suya: ajustarla no
                cambia la de los demás.
              </p>
            </div>
            <button
              className="btn btn-primary"
              onClick={() => setPicking(true)}
            >
              <Plus size={14} aria-hidden />
              Asignar otra rutina
            </button>
          </section>
          {data.map((a) => (
            <section key={a.id} className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3>{a.routine.name}</h3>
                  <p className="mt-1 text-sm text-ink-2">
                    Asignada el {longDate(a.assignedAt.slice(0, 10), true)}
                    {a.startDate
                      ? `. Empieza el ${longDate(a.startDate, true)}`
                      : ""}
                    .
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    to={`/rutinas/${a.routine.id}?miembro=${memberId}`}
                    className="btn btn-sm"
                  >
                    <Pencil size={14} aria-hidden />
                    Ajustar solo para este cliente
                  </Link>
                  <button
                    className="btn btn-danger btn-sm"
                    onClick={() => setAskRemove(a)}
                  >
                    Quitar
                  </button>
                </div>
              </div>
              <RoutineView routine={a.routine} />
            </section>
          ))}
        </>
      ) : (
        <section className="panel flex flex-col items-start gap-4 p-7">
          <h2>Todavía no tiene rutina</h2>
          <p className="text-ink-2">
            Elija una de sus rutinas guardadas. Le aparecerá en la app.
          </p>
          <button className="btn btn-primary" onClick={() => setPicking(true)}>
            Asignar rutina
          </button>
        </section>
      )}

      {picking && (
        <PickTemplate
          onClose={() => setPicking(false)}
          onPick={async (t) => {
            try {
              await assign(t);
            } catch (e) {
              const d =
                e instanceof api.ApiError
                  ? (e.data as { code?: string } | null)
                  : null;
              if (d?.code === "already-assigned") setDup(t);
              else throw e;
            }
          }}
        />
      )}
      {dup && (
        <Confirm
          title="Ya tiene esta rutina"
          confirmLabel="Asignar de todos modos"
          onClose={() => setDup(null)}
          onConfirm={() => assign(dup, true)}
        >
          Este cliente ya tiene “{dup.name}”. Si sigue, recibirá otra copia
          además de la que ya tiene.
        </Confirm>
      )}
      {askRemove && (
        <Confirm
          title="¿Quitar esta rutina?"
          confirmLabel="Quitar rutina"
          danger
          onClose={() => setAskRemove(null)}
          onConfirm={async () => {
            await api.unassignRoutine(memberId, askRemove.id);
            toast.show("Se quitó la rutina.");
            refresh();
          }}
        >
          Dejará de verla en la app. Sus plantillas no cambian.
        </Confirm>
      )}
    </div>
  );
}

export function PickTemplate({
  onClose,
  onPick,
}: {
  onClose: () => void;
  onPick: (t: api.RoutineSummary) => Promise<void>;
}) {
  const { data, loading, error } = useLoad(api.routines, []);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  return (
    <Modal title="Elegir rutina" onClose={onClose}>
      {loading && <SkeletonCards count={2} />}
      {error && <p className="font-bold text-late">{error}</p>}
      {data && data.length === 0 && (
        <p className="text-ink-2">
          No hay rutinas guardadas.{" "}
          <Link to="/rutinas/nueva" className="font-bold text-ink">
            Crear una rutina
          </Link>
        </p>
      )}
      {data && data.length > 0 && (
        <div className="flex flex-col gap-3">
          {data.map((t) => (
            <button
              key={t.id}
              className="btn h-auto min-h-[44px] justify-between py-3 text-left"
              disabled={busy !== null}
              onClick={async () => {
                setBusy(t.id);
                setErr(null);
                try {
                  await onPick(t);
                } catch (e) {
                  setErr(
                    e instanceof Error ? e.message : "No se pudo asignar.",
                  );
                  setBusy(null);
                }
              }}
            >
              <span>{busy === t.id ? "Asignando…" : t.name}</span>
              <span className="text-sm font-normal text-ink-2">
                {t.exercises} ejercicios
              </span>
            </button>
          ))}
        </div>
      )}
      {err && <p className="mt-4 font-bold text-late">{err}</p>}
      <button className="btn mt-6" onClick={onClose}>
        Cancelar
      </button>
    </Modal>
  );
}
