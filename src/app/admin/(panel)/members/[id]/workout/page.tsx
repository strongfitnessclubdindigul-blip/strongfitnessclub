import { notFound } from "next/navigation";
import { Suspense } from "react";
import { desc, eq, isNull } from "drizzle-orm";
import { can, requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { exerciseIndex } from "@/data/exercises";
import { fmtDate, isoDate } from "@/lib/admin/util";
import { dayNames, isRest, levelLabel, periodLabel, planDay } from "@/lib/admin/workout";
import { deleteWorkout, saveWorkout } from "../../../../_actions/workout";
import { ActionForm } from "@/components/admin/ActionForm";
import { MemberTabs } from "@/components/admin/MemberTabs";
import { PageTitle } from "@/components/admin/PageTitle";
import { WorkoutEditor } from "@/components/admin/WorkoutEditor";

export const metadata = { title: "Workout plan" };

export default function WorkoutPage({ params }: PageProps<"/admin/members/[id]/workout">) {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-white/5" aria-busy="true" />}>
      <Workout params={params} />
    </Suspense>
  );
}

const box = "rounded-2xl border border-line bg-card";
const summary = "flex min-h-14 cursor-pointer items-center px-5 font-semibold text-brand";

async function Workout({ params }: { params: PageProps<"/admin/members/[id]/workout">["params"] }) {
  const me = await requireUser();
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0 || id > 2147483647) notFound();
  const db = await getDb();
  const M = schema.members;
  const W = schema.workoutPlans;
  const [m] = await db.select({ id: M.id, name: M.name, code: M.code, healthNotes: M.healthNotes, consentWhatsapp: M.consentWhatsapp }).from(M).where(eq(M.id, id)).limit(1);
  if (!m) notFound();
  const [plans, templates] = await Promise.all([
    db.select({ w: W, by: schema.users.name }).from(W).leftJoin(schema.users, eq(schema.users.id, W.byUser)).where(eq(W.memberId, id)).orderBy(desc(W.id)).limit(12),
    db.select().from(W).where(isNull(W.memberId)).orderBy(W.title),
  ]);
  const today = isoDate();
  const cur = plans[0]?.w;
  const now = cur ? planDay(cur, today) : null;
  const names = exerciseIndex.map((e) => e.name);
  const edit = can.assignWorkouts(me.role);

  const options = (
    <div className="space-y-1">
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input type="checkbox" name="send" defaultChecked={m.consentWhatsapp} className="h-5 w-5 accent-[#ffc72c]" />
        Send it to the member on WhatsApp
      </label>
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input type="checkbox" name="asTemplate" className="h-5 w-5 accent-[#ffc72c]" />
        Also save as a template for other members
      </label>
    </div>
  );

  return (
    <>
      <PageTitle title={m.name} sub={`${m.code} · Workout plan`} />
      <MemberTabs id={m.id} active="workout" />
      {m.healthNotes && <p className="mb-4 rounded-xl bg-amber-400/10 px-4 py-3 text-sm text-amber-200">Health: {m.healthNotes}</p>}

      {cur && now ? (
        <>
          <div className="mb-4">
            <h2 className="font-display text-xl">{cur.title}</h2>
            <p className="text-sm text-muted">
              {levelLabel[cur.level]} · {periodLabel[cur.period]} · from {fmtDate(cur.startDate)}
              {cur.period === "monthly" ? ` · now in week ${now.week + 1}` : ""}
              {plans[0].by ? ` · by ${plans[0].by}` : ""}
            </p>
            {cur.notes && <p className="mt-1 text-sm">{cur.notes}</p>}
          </div>
          {Array.from({ length: cur.period === "monthly" ? 4 : 1 }, (_, w) => {
            const grid = (
              <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {dayNames.map((name, d) => {
                  const x = cur.days[w * 7 + d];
                  const isToday = w === now.week && d === now.day && cur.startDate <= today;
                  return (
                    <li key={name} className={`rounded-2xl border p-4 ${isToday ? "border-brand bg-brand-soft" : "border-line bg-card"}`}>
                      <p className="flex justify-between gap-2 font-semibold">
                        {name} {isToday && <span className="text-sm font-normal text-brand">Today</span>}
                      </p>
                      {isRest(x) ? (
                        <p className="mt-1 text-sm text-subtle">Rest</p>
                      ) : (
                        <>
                          {x.muscles.length > 0 && <p className="mt-1 text-sm text-brand">{x.muscles.join(", ")}</p>}
                          <p className="mt-1 text-sm break-words whitespace-pre-wrap text-muted">{x.work}</p>
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            );
            return cur.period === "monthly" ? (
              <details key={w} open={w === now.week} className="mb-3">
                <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Week {w + 1}</summary>
                {grid}
              </details>
            ) : (
              <div key={w}>{grid}</div>
            );
          })}
        </>
      ) : (
        <p className="rounded-2xl border border-dashed border-line p-8 text-center text-muted">No workout plan yet.</p>
      )}

      {edit && (
        <div className="mt-6 space-y-4">
          <details className={box} open={!cur}>
            <summary className={summary}>{cur ? "Write a new plan" : "Write the first plan"}</summary>
            <div className="border-t border-line p-4 sm:p-5">
              <ActionForm action={saveWorkout.bind(null, m.id, null)} submitLabel="Save workout plan">
                <WorkoutEditor templates={templates} exercises={names} today={today} />
                {options}
              </ActionForm>
            </div>
          </details>
          {cur && (
            <details className={box}>
              <summary className={summary}>Change the current plan</summary>
              <div className="space-y-5 border-t border-line p-4 sm:p-5">
                <ActionForm key={cur.id} action={saveWorkout.bind(null, m.id, cur.id)} submitLabel="Save changes" resetOnSuccess={false}>
                  <WorkoutEditor initial={cur} exercises={names} today={today} />
                  {options}
                </ActionForm>
                <ActionForm action={deleteWorkout.bind(null, m.id, cur.id)} submitLabel="Delete this plan" danger>
                  <p className="text-sm text-subtle">The earlier plan, if there is one, becomes the current one.</p>
                </ActionForm>
              </div>
            </details>
          )}
          {plans.length > 1 && (
            <details className={box}>
              <summary className={summary}>Earlier plans ({plans.length - 1})</summary>
              <ul className="divide-y divide-line border-t border-line px-5 text-sm">
                {plans.slice(1).map(({ w, by }) => (
                  <li key={w.id} className="py-3">
                    <details>
                      <summary className="cursor-pointer">
                        {w.title}{" "}
                        <span className="text-subtle">
                          {levelLabel[w.level]}, from {fmtDate(w.startDate)}
                          {by ? `, ${by}` : ""}
                        </span>
                      </summary>
                      <ul className="mt-2 space-y-2 text-muted">
                        {w.days.map((x, i) => (isRest(x) ? null : <li key={i} className="whitespace-pre-wrap">{`${w.period === "monthly" ? `Week ${Math.floor(i / 7) + 1}, ` : ""}${dayNames[i % 7]}: ${x.muscles.join(", ")}\n${x.work}`}</li>))}
                      </ul>
                    </details>
                  </li>
                ))}
              </ul>
            </details>
          )}
          {me.role === "owner" && templates.length > 0 && (
            <details className={box}>
              <summary className={summary}>Saved templates ({templates.length})</summary>
              <ul className="divide-y divide-line border-t border-line px-5">
                {templates.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                    <span>
                      {t.title} <span className="text-subtle">{levelLabel[t.level]}, {periodLabel[t.period]}</span>
                    </span>
                    <ActionForm action={deleteWorkout.bind(null, null, t.id)} submitLabel="Delete" danger className="">
                      {null}
                    </ActionForm>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </>
  );
}
