import Link from "next/link";
import { ActionForm } from "./ActionForm";
import { PlanPaymentFields, type PlanOption, type TrainerOption } from "./FormParts";
import { Field } from "./ui";
import { inputCls } from "./styles";
import { fmtDate } from "@/lib/admin/util";
import { addPersonalTraining, changePtTrainer, deletePersonalTraining, stopPersonalTraining } from "@/app/admin/_actions/members";

type PtRow = {
  id: number;
  planName: string;
  startDate: string;
  endDate: string;
  trainerId: number | null;
  stoppedAt: Date | null;
  stopReason: string | null;
};

/**
 * Personal training on a member's page: current and past PT with the trainer,
 * plus add / change trainer / stop / delete. Staff and owner manage it; trainers can view.
 */
export function PtPanel({
  memberId,
  rows,
  trainers,
  allTrainers,
  ptPlans,
  today,
  canManage,
  isOwner,
  sheetFor,
}: {
  memberId: number;
  rows: PtRow[];
  trainers: TrainerOption[];
  allTrainers: Map<number, string>;
  ptPlans: PlanOption[];
  today: string;
  canManage: boolean;
  isOwner: boolean;
  /** Trainers open only their own clients' sheets. */
  sheetFor: number | "all";
}) {
  const statusOf = (r: PtRow) =>
    r.stoppedAt ? { t: "Stopped", c: "bg-red-500/15 text-red-300" } : r.startDate > today ? { t: "Starts soon", c: "bg-white/10 text-muted" } : r.endDate >= today ? { t: "Active", c: "bg-emerald-500/15 text-emerald-300" } : { t: "Ended", c: "bg-white/10 text-muted" };

  return (
    <section className="rounded-2xl border border-line bg-card p-5">
      <h2 className="font-semibold">Personal training</h2>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-subtle">No personal training yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {rows.map((r) => {
            const s = statusOf(r);
            const trainer = r.trainerId ? allTrainers.get(r.trainerId) ?? "Removed trainer" : "No trainer assigned";
            const open = !r.stoppedAt && r.endDate >= today;
            return (
              <li key={r.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <span className="font-medium">{trainer}</span>
                    <span className="block text-sm text-subtle">
                      {r.planName} · {fmtDate(r.startDate)} – {fmtDate(r.endDate)}
                    </span>
                    {r.stoppedAt && <span className="block text-sm text-subtle">Stopped: {r.stopReason}</span>}
                  </span>
                  <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${s.c}`}>{s.t}</span>
                </div>
                {(sheetFor === "all" || sheetFor === r.trainerId) && (
                  <Link href={`/admin/pt/${r.id}`} className="link mt-1 inline-flex min-h-10 items-center text-sm">
                    Open training sheet
                  </Link>
                )}
                {canManage && open && (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-sm text-subtle hover:text-paper">Change trainer or stop</summary>
                    <div className="mt-3 space-y-5">
                      <ActionForm action={changePtTrainer.bind(null, r.id)} submitLabel="Change trainer" resetOnSuccess={false}>
                        <Field label="Trainer">
                          <select name="trainerId" defaultValue={r.trainerId ?? ""} className={inputCls}>
                            <option value="" disabled>
                              Choose trainer
                            </option>
                            {trainers.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name}
                              </option>
                            ))}
                          </select>
                        </Field>
                      </ActionForm>
                      <ActionForm action={stopPersonalTraining.bind(null, r.id)} submitLabel="Stop personal training" danger>
                        <Field label="Reason" hint="PT ends today. Payments stay as they are (fees are non-refundable).">
                          <input name="reason" required placeholder="e.g. Member asked to stop" className={inputCls} />
                        </Field>
                      </ActionForm>
                    </div>
                  </details>
                )}
                {isOwner && (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs text-subtle hover:text-paper">Added by mistake? Delete</summary>
                    <div className="mt-2">
                      <ActionForm action={deletePersonalTraining.bind(null, r.id)} submitLabel="Delete this PT" danger>
                        <p className="text-sm text-subtle">Only possible when no payment is linked to it.</p>
                      </ActionForm>
                    </div>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {canManage && (
        <details className="group mt-4 rounded-xl border border-line">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 font-semibold text-brand [&::-webkit-details-marker]:hidden">
            + Add personal training
            <span aria-hidden className="transition-transform group-open:rotate-45">
              +
            </span>
          </summary>
          <div className="border-t border-line p-4">
            {ptPlans.length === 0 ? (
              <p className="text-sm text-subtle">No personal training plan is set up. Add one in Plans &amp; prices.</p>
            ) : (
              <ActionForm action={addPersonalTraining.bind(null, memberId)} submitLabel="Add PT" pendingLabel="Adding…">
                <PlanPaymentFields prefix="pt_" plans={ptPlans} trainers={trainers} defaultStart={today} planLabel="PT plan" />
              </ActionForm>
            )}
          </div>
        </details>
      )}
    </section>
  );
}
