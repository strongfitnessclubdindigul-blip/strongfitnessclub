import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { and, asc, desc, eq, isNotNull, sql } from "drizzle-orm";
import { can, requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { waLink } from "@/lib/admin/notify";
import { awayMembers } from "@/lib/admin/queries";
import { addDays, fmtDate, fmtTime, isoDate } from "@/lib/admin/util";
import { markStaff, removeAttendance } from "../../_actions/attendance";
import { CheckInScanner } from "@/components/admin/CheckInScanner";
import { PageTitle } from "@/components/admin/PageTitle";
import { inputCls } from "@/components/admin/styles";

export const metadata = { title: "Attendance" };

const how = { scan: "Card scan", self: "Own phone", manual: "Front desk" } as const;

export default function AttendancePage({ searchParams }: PageProps<"/admin/attendance">) {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-white/5" aria-busy="true" />}>
      <Attendance searchParams={searchParams} />
    </Suspense>
  );
}

async function Attendance({ searchParams }: { searchParams: PageProps<"/admin/attendance">["searchParams"] }) {
  const me = await requireUser();
  if (!can.runFrontDesk(me.role)) redirect("/admin?denied=1");
  const sp = await searchParams;
  const today = isoDate();
  const day = typeof sp.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.day) && sp.day <= today ? sp.day : today;
  const isToday = day === today;
  const db = await getDb();
  const a = schema.attendance;
  const [visits, team, away] = await Promise.all([
    db
      .select({ id: a.id, inAt: a.inAt, outAt: a.outAt, method: a.method, memberId: schema.members.id, name: schema.members.name, code: schema.members.code })
      .from(a)
      .innerJoin(schema.members, eq(schema.members.id, a.memberId))
      .where(and(eq(a.day, day), isNotNull(a.memberId)))
      .orderBy(desc(a.inAt)),
    db
      .select({ id: schema.users.id, name: schema.users.name, role: schema.users.role, inAt: a.inAt, outAt: a.outAt, method: a.method })
      .from(schema.users)
      .leftJoin(a, and(eq(a.userId, schema.users.id), eq(a.day, day)))
      .where(sql`${schema.users.active} and ${schema.users.role} <> 'owner'`)
      .orderBy(asc(schema.users.role), asc(schema.users.name)),
    awayMembers(7),
  ]);
  const inside = visits.filter((v) => !v.outAt).length;

  return (
    <>
      <PageTitle
        title="Attendance"
        sub={`${isToday ? "Today" : fmtDate(day)}: ${visits.length} member${visits.length === 1 ? "" : "s"} came${isToday ? `, ${inside} not marked as left` : ""}.`}
        actions={
          <Link href="/admin/attendance/display" className="btn btn-secondary">
            Show check-in QR screen
          </Link>
        }
      />

      {isToday && (
        <section className="mb-4 rounded-2xl border border-line bg-card p-5">
          <h2 className="mb-4 font-semibold">Check in a member</h2>
          <CheckInScanner />
        </section>
      )}

      <div className="mb-4 flex flex-wrap items-end gap-2">
        <Link href={`/admin/attendance?day=${addDays(day, -1)}`} className="btn btn-secondary">
          Previous day
        </Link>
        <form method="get" className="flex items-end gap-2">
          <label>
            <span className="text-sm font-medium text-muted">Date</span>
            <input type="date" name="day" defaultValue={day} max={today} key={day} className={inputCls} />
          </label>
          <button type="submit" className="btn btn-secondary">
            Show
          </button>
        </form>
        {!isToday && (
          <Link href="/admin/attendance" className="btn btn-secondary">
            Today
          </Link>
        )}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <section className="min-w-0 rounded-2xl border border-line bg-card p-5">
          <h2 className="mb-3 font-semibold">Members</h2>
          {visits.length === 0 ? (
            <p className="text-sm text-subtle">No one checked in {isToday ? "yet today" : "on this day"}.</p>
          ) : (
            <ul className="divide-y divide-line">
              {visits.map((v) => (
                <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <Link href={`/admin/members/${v.memberId}`} className="min-w-0 hover:text-brand">
                    <span className="font-medium">{v.name}</span> <span className="text-subtle">{v.code}</span>
                  </Link>
                  <span className="flex items-center gap-3">
                    <span className="tabular-nums">
                      {fmtTime(v.inAt)}
                      {v.outAt ? ` – ${fmtTime(v.outAt)}` : ""} <span className="text-subtle">{how[v.method]}</span>
                    </span>
                    <form action={removeAttendance.bind(null, v.id)}>
                      <button type="submit" aria-label={`Remove ${v.name} from this day`} className="min-h-10 px-2 text-subtle hover:text-red-300">
                        Remove
                      </button>
                    </form>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-4">
          <section className="rounded-2xl border border-line bg-card p-5">
            <h2 className="mb-3 font-semibold">Staff and trainers</h2>
            {team.length === 0 && <p className="text-sm text-subtle">Add your team in Staff &amp; trainers.</p>}
            <ul className="divide-y divide-line">
              {team.map((u) => (
                <li key={u.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <span>
                    <span className="font-medium">{u.name}</span> <span className="text-subtle capitalize">{u.role}</span>
                    <span className={`block ${u.inAt ? "text-emerald-300" : "text-subtle"}`}>
                      {u.inAt ? `${fmtTime(u.inAt)}${u.outAt ? ` – ${fmtTime(u.outAt)}` : ""}` : isToday ? "Not arrived yet" : "Did not come"}
                    </span>
                  </span>
                  {isToday && !u.outAt && (
                    <form action={markStaff.bind(null, u.id, u.inAt ? "out" : "in")}>
                      <button type="submit" className="btn btn-secondary !min-h-10 !px-3 text-sm">
                        {u.inAt ? "Mark left" : "Mark arrived"}
                      </button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl border border-line bg-card p-5">
            <h2 className="font-semibold">Not seen for 7 days or more</h2>
            <p className="mt-1 mb-3 text-sm text-subtle">Active members who have checked in before. A short message often brings them back.</p>
            {away.length === 0 ? (
              <p className="text-sm text-subtle">Nobody.</p>
            ) : (
              <ul className="divide-y divide-line">
                {away.slice(0, 15).map((m) => {
                  const wa = waLink(m.phone, `Hi ${m.name}, we missed you at Strong Fitness Club! Your last visit was on ${fmtDate(m.lastDay)}. When are you coming back? Tell us if you need any help with your workout.`);
                  return (
                    <li key={m.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                      <Link href={`/admin/members/${m.id}`} className="min-w-0 hover:text-brand">
                        <span className="font-medium">{m.name}</span>
                        <span className="block text-subtle">Last visit {fmtDate(m.lastDay)}</span>
                      </Link>
                      {wa && (
                        <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-secondary !min-h-10 !px-3 text-sm">
                          WhatsApp
                        </a>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
