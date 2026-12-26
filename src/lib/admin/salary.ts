import type { SalaryKind, SalaryRate } from "../db/schema";
import { daysBetween } from "./util";

export const salaryKinds: Record<SalaryKind, string> = { salary: "Salary", advance: "Advance (part of the salary)", bonus: "Bonus", incentive: "Performance reward" };

export const nextMonth = (m: string) => {
  const [y, n] = m.split("-").map(Number);
  return n === 12 ? `${y + 1}-01` : `${y}-${String(n + 1).padStart(2, "0")}`;
};

/** Monthly salary that applied in a month (0 before the first rate). */
export const rateIn = (rates: SalaryRate[], month: string) => [...rates].sort((a, b) => b.from.localeCompare(a.from)).find((r) => r.from <= month)?.amount ?? 0;

/** A month's salary is due on the salary day of the next month (31 → last day of short months). */
export function salaryDueOn(month: string, day: number | null) {
  const next = nextMonth(month);
  const [y, m] = next.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${next}-${String(Math.min(day ?? 1, last)).padStart(2, "0")}`;
}

type Pay = { month: string; kind: SalaryKind; amount: number; settles: boolean };
export type SalaryMonth = { month: string; salary: number; paid: number; extra: number; left: number; dueOn: string; state: "paid" | "running" | "soon" | "late" };

/** Month by month since salary tracking started: salary, paid, rewards and what is left. Newest first. */
export function salaryMonths(e: { salaryRates: SalaryRate[]; salaryDay: number | null; leftOn: string | null }, pays: Pay[], today: string): SalaryMonth[] {
  const first = e.salaryRates.map((r) => r.from).sort()[0];
  if (!first) return [];
  const now = today.slice(0, 7);
  const last = e.leftOn && e.leftOn.slice(0, 7) < now ? e.leftOn.slice(0, 7) : now;
  const out: SalaryMonth[] = [];
  for (let m = first; m <= last && out.length < 240; m = nextMonth(m)) {
    const mine = pays.filter((p) => p.month === m);
    const sum = (ks: SalaryKind[]) => mine.filter((p) => ks.includes(p.kind)).reduce((s, p) => s + p.amount, 0);
    const salary = rateIn(e.salaryRates, m);
    const paid = sum(["salary", "advance"]);
    const left = mine.some((p) => p.settles) ? 0 : Math.max(0, salary - paid);
    const dueOn = salaryDueOn(m, e.salaryDay);
    const days = daysBetween(today, dueOn);
    out.push({ month: m, salary, paid, extra: sum(["bonus", "incentive"]), left, dueOn, state: left === 0 ? "paid" : days < 0 ? "late" : days <= 5 ? "soon" : "running" });
  }
  return out.reverse();
}
