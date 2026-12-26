import { and, asc, eq, gte, lt } from "drizzle-orm";
import { getUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { csvResponse } from "@/lib/admin/csv";
import { isMonth } from "@/lib/admin/form";
import { monthRange } from "@/lib/admin/reports";
import { salaryKinds } from "@/lib/admin/salary";
import { isoDate, payModeLabel } from "@/lib/admin/util";

/** Owner-only: one month of expenses and salary payments for Excel. */
export async function GET(req: Request) {
  const me = await getUser();
  if (!me || me.role !== "owner") return new Response("Not allowed", { status: 403 });
  const m = new URL(req.url).searchParams.get("month") ?? "";
  const month = isMonth(m) ? m : isoDate().slice(0, 7);
  const { from, next } = monthRange(month);
  const db = await getDb();
  const E = schema.expenses;
  const S = schema.salaryPayments;
  const [rows, pays] = await Promise.all([
    db.select({ e: { spentOn: E.spentOn, title: E.title, paidTo: E.paidTo, billNo: E.billNo, mode: E.mode, amount: E.amount, notes: E.notes, extra: E.extra }, c: schema.expenseCategories.name }).from(E).innerJoin(schema.expenseCategories, eq(schema.expenseCategories.id, E.categoryId)).where(and(gte(E.spentOn, from), lt(E.spentOn, next))),
    db.select({ s: S, name: schema.users.name }).from(S).innerJoin(schema.users, eq(schema.users.id, S.userId)).where(and(gte(S.paidOn, from), lt(S.paidOn, next))).orderBy(asc(S.paidOn)),
  ]);
  const all = [
    ...rows.map(({ e, c }) => [e.spentOn, c, e.title, e.paidTo, e.billNo, payModeLabel[e.mode], (e.amount / 100).toFixed(2), [e.notes, ...(e.extra ?? []).map((x) => `${x.label}: ${x.value}`)].filter(Boolean).join("; ")]),
    ...pays.map(({ s, name }) => [s.paidOn, salaryKinds[s.kind].split(" (")[0], `For ${s.month}`, name, "", payModeLabel[s.mode], (s.amount / 100).toFixed(2), s.note]),
  ].sort((a, b) => String(a[0]).localeCompare(String(b[0])));
  return csvResponse(`expenses-${month}.csv`, ["Date", "Type", "Details", "Paid to", "Bill no", "Mode", "Amount", "Notes"], all);
}
