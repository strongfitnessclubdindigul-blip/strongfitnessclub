import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { and, desc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { canFillSheet, canSeeSheet } from "@/lib/admin/pt";
import { addDays, daysBetween, fmtDate, isoDate } from "@/lib/admin/util";
import { deletePtDay, savePtDay } from "../../../_actions/pt";
import { ActionForm } from "@/components/admin/ActionForm";
import { PageTitle } from "@/components/admin/PageTitle";
import { Field } from "@/components/admin/ui";
import { inputCls } from "@/components/admin/styles";

export const metadata = { title: "Training sheet" };

export default function PtSheetPage({ params, searchParams }: PageProps<"/admin/pt/[id]">) {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-white/5" aria-busy="true" />}>
      <Sheet params={params} searchParams={searchParams} />
    </Suspense>
  );
}

const time12 = (t: string | null) => {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};
const weekday = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", timeZone: "UTC" });

function YesNo({ name, label, value, no }: { name: string; label: string; value?: boolean; no: string }) {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-muted">{label}</legend>
      <div className="mt-1.5 grid grid-cols-2 gap-2">
        {[
          { v: "yes", l: "Came" },
          { v: "no", l: no },
        ].map((o) => (
          <label key={o.v} className="flex min-h-12 items-center gap-2 rounded-lg border border-line px-3 has-[:checked]:border-brand has-[:checked]:text-brand">
            <input type="radio" name={name} value={o.v} required defaultChecked={value === undefined ? o.v === "yes" : value === (o.v === "yes")} className="h-5 w-5 accent-[#ffc72c]" />
            {o.l}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

async function Sheet({ params, searchParams }: { params: PageProps<"/admin/pt/[id]">["params"]; searchParams: PageProps<"/admin/pt/[id]">["searchParams"] }) {
  const me = await requireUser();
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) notFound();
  const db = await getDb();
  const found = (
    await db
      .select({ ms: schema.memberships, m: { id: schema.members.id, name: schema.members.name, code: schema.members.code, healthNotes: schema.members.healthNotes }, trainer: schema.users.name })
      .from(schema.memberships)
      .innerJoin(schema.members, eq(schema.members.id, schema.memberships.memberId))
      .leftJoin(schema.users, eq(schema.users.id, schema.memberships.trainerId))
      .where(and(eq(schema.memberships.id, id), eq(schema.memberships.kind, "pt")))
      .limit(1)
  )[0];
  if (!found) notFound();
  const { ms, m, trainer } = found;
  if (!canSeeSheet(me, ms)) redirect("/admin/pt?denied=1");
  const rows = await db.select().from(schema.ptSessions).where(eq(schema.ptSessions.membershipId, id)).orderBy(desc(schema.ptSessions.day));

  const today = isoDate();
  const lastDay = ms.endDate < today ? ms.endDate : today;
  const started = ms.startDate <= today;
  const byDay = new Map(rows.map((r) => [r.day, r]));
  const sp = await searchParams;
  const day = typeof sp.day === "string" && sp.day >= ms.startDate && sp.day <= lastDay && !Number.isNaN(Date.parse(sp.day)) ? sp.day : lastDay;
  const cur = byDay.get(day);
  const planned = rows.find((r) => r.day < day && r.nextWorkout)?.nextWorkout;
  const days: string[] = [];
  if (started) for (let d = lastDay; d >= ms.startDate; d = addDays(d, -1)) days.push(d);
  for (const r of rows) if (!days.includes(r.day)) days.push(r.day); // kept visible if the end date was corrected
  days.sort().reverse();

  const held = rows.filter((r) => r.trainerPresent && r.memberPresent).length;
  const memberAbsent = rows.filter((r) => r.trainerPresent && !r.memberPresent).length;
  const edit = canFillSheet(me, ms) && started;

  return (
    <>
      <PageTitle
        title={m.name}
        sub={`${m.code} · with ${trainer ?? "no trainer"} · ${fmtDate(ms.startDate)} to ${fmtDate(ms.endDate)}${ms.stoppedAt ? " · stopped" : ""}`}
        actions={
          <>
            <Link href={`/admin/members/${m.id}`} className="btn btn-secondary">
              Member page
            </Link>
            <Link href="/admin/pt" className="btn btn-secondary">
              All clients
            </Link>
          </>
        }
      />
      <dl className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Days trained", `${held} of ${daysBetween(ms.startDate, ms.endDate) + 1}`],
          ["Member absent", memberAbsent],
          ["Trainer absent", ms.extendedDays ? `${ms.extendedDays} (+${ms.extendedDays} day${ms.extendedDays === 1 ? "" : "s"} added)` : 0],
          ["Days left", ms.stoppedAt ? "Stopped" : Math.max(0, daysBetween(today, ms.endDate))],
        ].map(([k, v]) => (
          <div key={k} className="rounded-2xl border border-line bg-card p-4">
            <dt className="text-sm text-muted">{k}</dt>
            <dd className="mt-1 font-display text-xl tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      {m.healthNotes && <p className="mb-4 rounded-xl bg-amber-400/10 px-4 py-3 text-sm text-amber-200">Health: {m.healthNotes}</p>}

      <div className={edit ? "grid gap-4 xl:grid-cols-[1fr_1.3fr]" : ""}>
        {edit && (
          <section className="h-fit rounded-2xl border border-line bg-card p-5">
            <h2 className="font-semibold">
              {cur ? "Edit" : "Fill"} {weekday(day)}, {fmtDate(day)}
              {day === today && " (today)"}
            </h2>
            {planned && (
              <p className="mt-2 text-sm">
                <span className="text-subtle">Planned last time: </span>
                {planned}
              </p>
            )}
            <div className="mt-4">
              <ActionForm key={day} action={savePtDay.bind(null, id)} submitLabel="Save this day" resetOnSuccess={false}>
                <input type="hidden" name="day" value={day} />
                <YesNo name="trainer" label="Trainer" value={cur?.trainerPresent} no="Absent (+1 day)" />
                <YesNo name="member" label="Member" value={cur?.memberPresent} no="Absent" />
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Started">
                    <input name="startTime" type="time" defaultValue={cur?.startTime ?? ""} className={inputCls} />
                  </Field>
                  <Field label="Ended">
                    <input name="endTime" type="time" defaultValue={cur?.endTime ?? ""} className={inputCls} />
                  </Field>
                </div>
                <Field label="Workout done">
                  <textarea name="workout" rows={3} defaultValue={cur?.workout ?? planned ?? ""} placeholder="e.g. Chest: bench press 4×10, incline dumbbell 3×12" className={inputCls} />
                </Field>
                <Field label="Next workout">
                  <textarea name="nextWorkout" rows={2} defaultValue={cur?.nextWorkout ?? ""} placeholder="e.g. Back and biceps" className={inputCls} />
                </Field>
                <Field label="Notes">
                  <input name="notes" defaultValue={cur?.notes ?? ""} className={inputCls} />
                </Field>
              </ActionForm>
            </div>
          </section>
        )}

        <section className="min-w-0 rounded-2xl border border-line bg-card p-5">
          <h2 className="mb-3 font-semibold">Sheet</h2>
          {days.length === 0 ? (
            <p className="text-sm text-subtle">Training starts on {fmtDate(ms.startDate)}.</p>
          ) : (
            <ol className="divide-y divide-line">
              {days.map((d) => {
                const r = byDay.get(d);
                const state = !r ? null : !r.trainerPresent ? { t: "Trainer absent, +1 day", c: "bg-amber-400/15 text-amber-300" } : !r.memberPresent ? { t: "Member absent", c: "bg-red-500/15 text-red-300" } : { t: "Trained", c: "bg-emerald-500/15 text-emerald-300" };
                return (
                  <li key={d} className="flex items-start justify-between gap-3 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">
                          {weekday(d)}, {fmtDate(d)}
                        </span>
                        {state ? <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${state.c}`}>{state.t}</span> : <span className="text-subtle">Not filled</span>}
                        {r?.startTime && (
                          <span className="text-subtle tabular-nums">
                            {time12(r.startTime)}
                            {r.endTime ? ` – ${time12(r.endTime)}` : ""}
                          </span>
                        )}
                      </p>
                      {r?.workout && <p className="mt-1 break-words whitespace-pre-wrap">{r.workout}</p>}
                      {r?.nextWorkout && <p className="mt-1 break-words text-muted">Next: {r.nextWorkout}</p>}
                      {r?.notes && <p className="mt-1 break-words text-subtle">{r.notes}</p>}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {edit && d >= ms.startDate && d <= lastDay && (
                        <Link href={`/admin/pt/${id}?day=${d}`} className="link inline-flex min-h-10 items-center px-2" aria-label={`${r ? "Edit" : "Fill"} ${fmtDate(d)}`}>
                          {r ? "Edit" : "Fill"}
                        </Link>
                      )}
                      {r && me.role === "owner" && (
                        <form action={deletePtDay.bind(null, id, d)}>
                          <button type="submit" aria-label={`Clear ${fmtDate(d)}`} className="min-h-10 px-2 text-subtle hover:text-red-300">
                            Clear
                          </button>
                        </form>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>
    </>
  );
}
