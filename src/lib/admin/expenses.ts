import "server-only";
import { and, asc, eq, gte, lt, sql } from "drizzle-orm";
import { getDb, schema } from "../db";
import { monthRange } from "./reports";
import { salaryMonths } from "./salary";
import { isoDate, istStart } from "./util";

const { expenses: E, expenseCategories: C, salaryPayments: S, payments: P, employees, users } = schema;
const total = (col: typeof E.amount | typeof S.amount | typeof P.amount) => sql<number>`coalesce(sum(${col}), 0)`.mapWith(Number);

/** Month n months before "2026-12". */
export function monthsBack(month: string, n: number) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 - n, 1)).toISOString().slice(0, 7);
}

/** Money in and money out for one month. Salaries come from the staff pages, so they are never typed twice. */
export async function monthMoney(month: string) {
  const db = await getDb();
  const { from, next } = monthRange(month);
  const [[income], byCategory, [salaries]] = await Promise.all([
    db.select({ t: total(P.amount) }).from(P).where(and(eq(P.voided, false), gte(P.paidAt, istStart(from)), lt(P.paidAt, istStart(next)))),
    db
      .select({ id: C.id, name: C.name, t: total(E.amount), n: sql<number>`count(*)`.mapWith(Number) })
      .from(E)
      .innerJoin(C, eq(C.id, E.categoryId))
      .where(and(gte(E.spentOn, from), lt(E.spentOn, next)))
      .groupBy(C.id, C.name)
      .orderBy(sql`3 desc`),
    db.select({ t: total(S.amount) }).from(S).where(and(gte(S.paidOn, from), lt(S.paidOn, next))),
  ]);
  const other = byCategory.reduce((s, r) => s + r.t, 0);
  return { month, income: income.t, byCategory, salaries: salaries.t, spent: other + salaries.t, left: income.t - other - salaries.t };
}

/** The last 12 months up to `month`, newest first. */
export async function moneyArchive(month: string) {
  const db = await getDb();
  const from = monthRange(monthsBack(month, 11)).from;
  const { next } = monthRange(month);
  const [inc, exp, sal] = await Promise.all([
    db
      .select({ m: sql<string>`to_char(${P.paidAt} at time zone 'Asia/Kolkata', 'YYYY-MM')`, t: total(P.amount) })
      .from(P)
      .where(and(eq(P.voided, false), gte(P.paidAt, istStart(from)), lt(P.paidAt, istStart(next))))
      .groupBy(sql`1`),
    db.select({ m: sql<string>`to_char(${E.spentOn}, 'YYYY-MM')`, t: total(E.amount) }).from(E).where(and(gte(E.spentOn, from), lt(E.spentOn, next))).groupBy(sql`1`),
    db.select({ m: sql<string>`to_char(${S.paidOn}, 'YYYY-MM')`, t: total(S.amount) }).from(S).where(and(gte(S.paidOn, from), lt(S.paidOn, next))).groupBy(sql`1`),
  ]);
  const of = (rows: { m: string; t: number }[], m: string) => rows.find((r) => r.m === m)?.t ?? 0;
  return Array.from({ length: 12 }, (_, i) => monthsBack(month, i))
    .map((m) => {
      const income = of(inc, m);
      const spent = of(exp, m) + of(sal, m);
      return { month: m, income, spent, left: income - spent };
    })
    .filter((r) => r.income || r.spent || r.month === month);
}

/** Salary position of everyone on the staff list. */
export async function salaryOverview() {
  const db = await getDb();
  const today = isoDate();
  const [people, pays] = await Promise.all([
    db
      .select({ id: users.id, name: users.name, active: users.active, rates: employees.salaryRates, salaryDay: employees.salaryDay, leftOn: employees.leftOn })
      .from(users)
      .innerJoin(employees, eq(employees.userId, users.id))
      .orderBy(asc(users.name)),
    db.select({ userId: S.userId, month: S.month, kind: S.kind, amount: S.amount, settles: S.settles }).from(S),
  ]);
  return people.map((p) => {
    const months = salaryMonths({ salaryRates: p.rates, salaryDay: p.salaryDay, leftOn: p.leftOn }, pays.filter((x) => x.userId === p.id), today);
    return { id: p.id, name: p.name, active: p.active, months, toPay: months.filter((m) => m.state === "late" || m.state === "soon") };
  });
}
