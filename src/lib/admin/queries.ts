import "server-only";
import { and, desc, eq, gte, ilike, lt, or, sql } from "drizzle-orm";
import { getDb, schema } from "../db";
import { addDays, isoDate, istStart, statusFor, type MemberStatus } from "./util";

const { members, memberships, payments, users, loginLogs, attendance } = schema;

/** Active members who have checked in before, but not in the last `days` days. */
export async function awayMembers(days: number) {
  const db = await getDb();
  const today = isoDate();
  const last = db
    .select({ memberId: attendance.memberId, day: sql<string>`max(${attendance.day})::text`.as("last_day") })
    .from(attendance)
    .groupBy(attendance.memberId)
    .as("last_visit");
  return db
    .select({ id: members.id, name: members.name, phone: members.phone, lastDay: last.day })
    .from(members)
    .innerJoin(last, eq(last.memberId, members.id))
    .where(
      and(
        sql`${last.day} <= ${addDays(today, -days)}`,
        sql`exists (select 1 from memberships ms where ms.member_id = ${members.id} and ms.kind = 'membership' and ms.start_date <= ${today} and ms.end_date >= ${today})`,
      ),
    )
    .orderBy(last.day)
    .limit(100);
}

/** Latest membership end date per member (gym plans only, not PT). */
async function latestEnd() {
  const db = await getDb();
  return db
    .select({
      memberId: memberships.memberId,
      endDate: sql<string>`max(${memberships.endDate})`.as("end_date"),
    })
    .from(memberships)
    .where(eq(memberships.kind, "membership"))
    .groupBy(memberships.memberId)
    .as("latest");
}

export type MemberRow = {
  id: number;
  code: string;
  name: string;
  phone: string;
  gender: string | null;
  batch: string | null;
  photo: string | null;
  endDate: string | null;
  status: MemberStatus;
};

export async function listMembers({ q, status }: { q?: string; status?: string }) {
  const db = await getDb();
  const latest = await latestEnd();
  const today = isoDate();
  const term = q?.trim();
  const rows = await db
    .select({
      id: members.id,
      code: members.code,
      name: members.name,
      phone: members.phone,
      gender: members.gender,
      batch: members.batch,
      photo: members.photo,
      endDate: latest.endDate,
    })
    .from(members)
    .leftJoin(latest, eq(latest.memberId, members.id))
    .where(term ? or(ilike(members.name, `%${term}%`), ilike(members.phone, `%${term}%`), ilike(members.code, `%${term}%`)) : undefined)
    .orderBy(desc(members.createdAt))
    .limit(500);
  const withStatus: MemberRow[] = rows.map((r) => ({ ...r, endDate: r.endDate ?? null, status: statusFor(r.endDate, today) }));
  return status && status !== "all" ? withStatus.filter((r) => r.status === status) : withStatus;
}

const sumPaid = sql<number>`coalesce(sum(${payments.amount}), 0)::int`;

export async function dashboardData() {
  const db = await getDb();
  const today = isoDate();
  const startToday = istStart(today);
  const monthStartIso = `${today.slice(0, 8)}01`;
  const monthStart = istStart(monthStartIso);
  const lastMonthStartIso = (() => {
    const [y, m] = today.split("-").map(Number);
    const d = new Date(Date.UTC(m === 1 ? y - 1 : y, m === 1 ? 11 : m - 2, 1));
    return d.toISOString().slice(0, 10);
  })();
  const sameDayLastMonth = istStart(addDays(lastMonthStartIso, Number(today.slice(8, 10)) - 1 + 1));
  const notVoid = eq(payments.voided, false);

  const [todayByMode, [month], [lastMonthToDate], latestRows, newThisMonth, recent, staff, todaysLogins, monthly, teamIn, [visits]] = await Promise.all([
    db
      .select({ mode: payments.mode, total: sumPaid, n: sql<number>`count(*)::int` })
      .from(payments)
      .where(and(notVoid, gte(payments.paidAt, startToday)))
      .groupBy(payments.mode),
    db.select({ total: sumPaid }).from(payments).where(and(notVoid, gte(payments.paidAt, monthStart))),
    db
      .select({ total: sumPaid })
      .from(payments)
      .where(and(notVoid, gte(payments.paidAt, istStart(lastMonthStartIso)), lt(payments.paidAt, sameDayLastMonth))),
    (async () => {
      const latest = await latestEnd();
      return db
        .select({ id: members.id, name: members.name, code: members.code, phone: members.phone, gender: members.gender, batch: members.batch, endDate: latest.endDate })
        .from(members)
        .leftJoin(latest, eq(latest.memberId, members.id));
    })(),
    db.select({ n: sql<number>`count(*)::int` }).from(members).where(gte(members.createdAt, monthStart)),
    db
      .select({ id: payments.id, amount: payments.amount, mode: payments.mode, docNo: payments.docNo, paidAt: payments.paidAt, name: members.name, memberId: members.id, voided: payments.voided })
      .from(payments)
      .innerJoin(members, eq(members.id, payments.memberId))
      .orderBy(desc(payments.paidAt))
      .limit(8),
    db.select({ id: users.id, name: users.name, role: users.role, active: users.active, lastLoginAt: users.lastLoginAt }).from(users).orderBy(users.role, users.name),
    db
      .selectDistinctOn([loginLogs.userId], { userId: loginLogs.userId, at: loginLogs.at })
      .from(loginLogs)
      .where(and(eq(loginLogs.success, true), gte(loginLogs.at, startToday)))
      .orderBy(loginLogs.userId, loginLogs.at),
    db
      .select({ month: sql<string>`to_char(${payments.paidAt} at time zone 'Asia/Kolkata', 'YYYY-MM')`, total: sumPaid })
      .from(payments)
      .where(and(notVoid, gte(payments.paidAt, istStart(addDays(monthStartIso, -160)))))
      .groupBy(sql`1`)
      .orderBy(sql`1`),
    db.select({ userId: attendance.userId, inAt: attendance.inAt, outAt: attendance.outAt }).from(attendance).where(and(eq(attendance.day, today), sql`${attendance.userId} is not null`)),
    db.select({ n: sql<number>`count(*)::int` }).from(attendance).where(and(eq(attendance.day, today), sql`${attendance.memberId} is not null`)),
  ]);

  const withStatus = latestRows.map((r) => ({ ...r, status: statusFor(r.endDate, today) }));
  const active = withStatus.filter((r) => r.status === "active" || r.status === "expiring");
  const firstLogin = new Map(todaysLogins.map((l) => [l.userId, l.at]));

  const split = (key: "gender" | "batch") => {
    const m = new Map<string, number>();
    for (const r of active) m.set(r[key] || "Not set", (m.get(r[key] || "Not set") ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  };

  return {
    today,
    todayTotal: todayByMode.reduce((s, r) => s + r.total, 0),
    todayCount: todayByMode.reduce((s, r) => s + r.n, 0),
    todayByMode,
    monthTotal: month.total,
    lastMonthToDate: lastMonthToDate.total,
    activeCount: active.length,
    totalMembers: withStatus.length,
    expiringSoon: withStatus
      .filter((r) => r.status === "expiring")
      .sort((a, b) => (a.endDate ?? "").localeCompare(b.endDate ?? "")),
    recentlyExpired: withStatus.filter((r) => r.status === "expired" && r.endDate && r.endDate >= addDays(today, -30)),
    newThisMonth: newThisMonth[0].n,
    genderSplit: split("gender"),
    batchSplit: split("batch"),
    recent,
    staff: staff.map((s) => ({ ...s, firstLoginToday: firstLogin.get(s.id) ?? null, arrived: teamIn.find((t) => t.userId === s.id) ?? null })),
    visitsToday: visits.n,
    monthly,
  };
}
