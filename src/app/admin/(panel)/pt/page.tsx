import Link from "next/link";
import { Suspense } from "react";
import { and, asc, eq, sql } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { daysBetween, fmtDate, isoDate } from "@/lib/admin/util";
import { PageTitle } from "@/components/admin/PageTitle";

export const metadata = { title: "Personal training" };

export default function PtPage({ searchParams }: PageProps<"/admin/pt">) {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-white/5" aria-busy="true" />}>
      <PtList searchParams={searchParams} />
    </Suspense>
  );
}

async function PtList({ searchParams }: { searchParams: PageProps<"/admin/pt">["searchParams"] }) {
  const me = await requireUser();
  const sp = await searchParams;
  const past = sp.show === "past";
  const isTrainer = me.role === "trainer";
  const trainerId = isTrainer ? me.id : Number(sp.trainer) || 0;
  const today = isoDate();
  const db = await getDb();
  const ms = schema.memberships;
  const [rows, trainers] = await Promise.all([
    db
      .select({
        id: ms.id,
        startDate: ms.startDate,
        endDate: ms.endDate,
        extendedDays: ms.extendedDays,
        name: schema.members.name,
        code: schema.members.code,
        trainer: schema.users.name,
        held: sql<number>`(select count(*)::int from pt_sessions s where s.membership_id = ${ms.id} and s.trainer_present and s.member_present)`,
        filledToday: sql<boolean>`exists (select 1 from pt_sessions s where s.membership_id = ${ms.id} and s.day = ${today})`,
        next: sql<string | null>`(select s.next_workout from pt_sessions s where s.membership_id = ${ms.id} and s.next_workout is not null order by s.day desc limit 1)`,
      })
      .from(ms)
      .innerJoin(schema.members, eq(schema.members.id, ms.memberId))
      .leftJoin(schema.users, eq(schema.users.id, ms.trainerId))
      .where(and(eq(ms.kind, "pt"), trainerId ? eq(ms.trainerId, trainerId) : undefined, past ? sql`(${ms.endDate} < ${today} or ${ms.stoppedAt} is not null)` : sql`${ms.endDate} >= ${today} and ${ms.stoppedAt} is null`))
      .orderBy(past ? sql`${ms.endDate} desc` : asc(schema.members.name))
      .limit(300),
    isTrainer ? [] : db.select({ id: schema.users.id, name: schema.users.name }).from(schema.users).where(eq(schema.users.role, "trainer")).orderBy(asc(schema.users.name)),
  ]);
  const running = rows.filter((r) => r.startDate <= today);
  const left = running.filter((r) => !r.filledToday).length;
  const link = (t: number, p: boolean) => `/admin/pt?${new URLSearchParams({ ...(t ? { trainer: String(t) } : {}), ...(p ? { show: "past" } : {}) })}`;

  return (
    <>
      <PageTitle
        title={isTrainer ? "My clients" : "Personal training"}
        sub={past ? `${rows.length} finished` : `${rows.length} running. ${left ? `${left} sheet${left === 1 ? "" : "s"} not filled today.` : "All sheets filled today."}`}
        actions={
          <Link href={link(isTrainer ? 0 : trainerId, !past)} className="btn btn-secondary">
            {past ? "Show running" : "Show finished"}
          </Link>
        }
      />
      {!isTrainer && trainers.length > 0 && (
        <nav aria-label="Filter by trainer" className="mb-4 flex flex-wrap gap-2">
          {[{ id: 0, name: "All trainers" }, ...trainers].map((t) => (
            <Link
              key={t.id}
              href={link(t.id, past)}
              aria-current={t.id === trainerId ? "true" : undefined}
              className="inline-flex min-h-10 items-center rounded-lg border border-line px-3 text-sm text-muted hover:text-paper aria-[current=true]:border-brand aria-[current=true]:text-brand"
            >
              {t.name}
            </Link>
          ))}
        </nav>
      )}
      {rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line p-10 text-center text-muted">
          {past ? "No finished personal training." : isTrainer ? "No clients are assigned to you yet." : "No personal training is running. Add it from a member's page."}
        </p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((r) => {
            const total = daysBetween(r.startDate, r.endDate) + 1;
            const daysLeft = daysBetween(today, r.endDate);
            return (
              <li key={r.id}>
                <Link href={`/admin/pt/${r.id}`} className="flex h-full flex-col rounded-2xl border border-line bg-card p-5 transition-colors hover:border-brand">
                  <span className="flex items-start justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block font-semibold">{r.name}</span>
                      <span className="block text-sm text-subtle">
                        {r.code}
                        {!isTrainer && ` · ${r.trainer ?? "No trainer"}`}
                      </span>
                    </span>
                    {!past && (
                      <span className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-semibold ${r.startDate > today ? "bg-white/10 text-muted" : r.filledToday ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-400/15 text-amber-300"}`}>
                        {r.startDate > today ? "Starts soon" : r.filledToday ? "Filled today" : "Fill today"}
                      </span>
                    )}
                  </span>
                  <span className="mt-3 text-sm text-muted">
                    {fmtDate(r.startDate)} – {fmtDate(r.endDate)}
                    {r.extendedDays > 0 && ` (+${r.extendedDays} extra)`}
                  </span>
                  <span className="text-sm text-muted">
                    {r.held} of {total} days trained{!past && r.startDate <= today ? `, ${daysLeft} day${daysLeft === 1 ? "" : "s"} left` : ""}
                  </span>
                  {!past && r.next && <span className="mt-3 line-clamp-2 text-sm"><span className="text-subtle">Next: </span>{r.next}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
