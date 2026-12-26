import "server-only";
import { and, asc, desc, eq, gte, lt, sql } from "drizzle-orm";
import { getDb, schema } from "../db";
import { openDues } from "./dues";
import { addDays, isoDate, istStart } from "./util";

const { payments, members, memberships, users, attendance } = schema;
const int = (q: ReturnType<typeof sql>) => sql<number>`${q}`.mapWith(Number);

export const monthRange = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
  return { from: `${month}-01`, next, to: addDays(next, -1) };
};

/** Members who still owe money, one row each, with the earliest promised date. */
export async function duesList() {
  const rows = new Map<number, { id: number; name: string; code: string; phone: string; due: number; dueDate: string | null }>();
  for (const d of await openDues()) {
    const r = rows.get(d.memberId);
    if (r) r.due += d.due;
    else rows.set(d.memberId, { id: d.memberId, name: d.member.name, code: d.member.code, phone: d.member.phone, due: d.due, dueDate: d.dueDate });
  }
  return [...rows.values()];
}

export async function monthReport(month: string) {
  const db = await getDb();
  const { from, next, to } = monthRange(month);
  const start = istStart(from);
  const end = istStart(next);
  const today = isoDate();
  const inMonth = and(eq(payments.voided, false), gte(payments.paidAt, start), lt(payments.paidAt, end));
  const total = int(sql`coalesce(sum(${payments.amount}), 0)`);
  const n = int(sql`count(*)`);

  const [byKind, byMode, byStaff, joined, ended, visitsByDay, visitsByHour, trainers, team, dues] = await Promise.all([
    db
      .select({ plan: sql<string>`coalesce(${memberships.planName}, 'Other')`, total, n })
      .from(payments)
      .leftJoin(memberships, eq(memberships.id, payments.membershipId))
      .where(inMonth)
      .groupBy(sql`1`)
      .orderBy(sql`2 desc`),
    db.select({ mode: payments.mode, total, n }).from(payments).where(inMonth).groupBy(payments.mode).orderBy(sql`2 desc`),
    db
      .select({ name: sql<string>`coalesce(${users.name}, 'Unknown')`, total, n })
      .from(payments)
      .leftJoin(users, eq(users.id, payments.receivedBy))
      .where(inMonth)
      .groupBy(sql`1`)
      .orderBy(sql`2 desc`),
    db.select({ n }).from(members).where(and(gte(members.createdAt, start), lt(members.createdAt, end))),
    // Gym plans that ended in the month, and how many of those members have a later plan
    db
      .select({
        n,
        renewed: int(sql`count(*) filter (where exists (select 1 from memberships m2 where m2.member_id = ${memberships.memberId} and m2.kind = 'membership' and m2.end_date > ${memberships.endDate}))`),
      })
      .from(memberships)
      .where(and(eq(memberships.kind, "membership"), gte(memberships.endDate, from), sql`${memberships.endDate} < ${next < today ? next : today}`)),
    db
      .select({ day: attendance.day, n })
      .from(attendance)
      .where(and(sql`${attendance.memberId} is not null`, gte(attendance.day, from), lt(attendance.day, next)))
      .groupBy(attendance.day)
      .orderBy(asc(attendance.day)),
    db
      .select({ hour: int(sql`extract(hour from ${attendance.inAt} at time zone 'Asia/Kolkata')`), n })
      .from(attendance)
      .where(and(sql`${attendance.memberId} is not null`, gte(attendance.day, from), lt(attendance.day, next)))
      .groupBy(sql`1`)
      .orderBy(sql`1`),
    db
      .select({
        id: users.id,
        name: users.name,
        active: users.active,
        clients: int(sql`(select count(distinct m.member_id) from memberships m where m.kind = 'pt' and m.trainer_id = ${users.id} and m.start_date < ${next} and m.end_date >= ${from})`),
        held: int(sql`(select count(*) from pt_sessions s where s.trainer_id = ${users.id} and s.day >= ${from} and s.day < ${next} and s.trainer_present and s.member_present)`),
        absent: int(sql`(select count(distinct s.day) from pt_sessions s where s.trainer_id = ${users.id} and s.day >= ${from} and s.day < ${next} and not s.trainer_present)`),
        checks: int(sql`(select count(*) from measurements x where x.by_user = ${users.id} and x.taken_on >= ${from} and x.taken_on < ${next})`),
        sales: int(sql`(select coalesce(sum(p.amount), 0) from payments p join memberships m on m.id = p.membership_id where m.kind = 'pt' and m.trainer_id = ${users.id} and not p.voided and p.paid_at >= ${start.toISOString()}::timestamptz and p.paid_at < ${end.toISOString()}::timestamptz)`),
      })
      .from(users)
      .where(eq(users.role, "trainer"))
      .orderBy(desc(users.active), asc(users.name)),
    db
      .select({
        id: users.id,
        name: users.name,
        role: users.role,
        days: int(sql`count(${attendance.id})`),
        avgIn: sql<string | null>`to_char(avg((${attendance.inAt} at time zone 'Asia/Kolkata')::time), 'HH24:MI')`,
      })
      .from(users)
      .leftJoin(attendance, and(eq(attendance.userId, users.id), gte(attendance.day, from), lt(attendance.day, next)))
      .where(sql`${users.role} <> 'owner' and ${users.active}`)
      .groupBy(users.id, users.name, users.role)
      .orderBy(asc(users.role), asc(users.name)),
    duesList(),
  ]);
  return {
    from,
    to,
    byKind,
    byMode,
    byStaff,
    joined: joined[0].n,
    ended: ended[0].n,
    renewed: ended[0].renewed,
    visitsByDay,
    visitsByHour,
    trainers,
    team,
    dues,
    total: byMode.reduce((s, r) => s + r.total, 0),
    count: byMode.reduce((s, r) => s + r.n, 0),
  };
}
