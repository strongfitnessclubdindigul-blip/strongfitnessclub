import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { getDb, schema } from "../db";

const { memberships, payments, members } = schema;

export type PlanBalance = {
  membershipId: number;
  memberId: number;
  planName: string;
  kind: "membership" | "pt";
  startDate: string;
  endDate: string;
  price: number;
  paid: number;
  due: number;
  dueDate: string | null;
};

type Ms = Omit<PlanBalance, "membershipId" | "paid" | "due"> & { id: number };
type Paid = { memberId: number; membershipId: number | null; total: number };

/**
 * Splits one member's payments over their plans. Money goes first to the plan it was
 * taken for; anything extra or not linked to a plan covers the oldest unpaid plan.
 */
export function balances(plans: Ms[], paid: Paid[]): PlanBalance[] {
  const linked = new Map<number, number>();
  let pool = 0;
  for (const p of paid) {
    if (p.membershipId && plans.some((m) => m.id === p.membershipId)) linked.set(p.membershipId, (linked.get(p.membershipId) ?? 0) + p.total);
    else pool += p.total;
  }
  const rows = [...plans]
    .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.id - b.id)
    .map(({ id, ...m }) => {
      const got = linked.get(id) ?? 0;
      pool += Math.max(0, got - m.price);
      return { ...m, membershipId: id, paid: Math.min(got, m.price), due: 0 };
    });
  for (const r of rows) {
    const extra = Math.min(pool, r.price - r.paid);
    pool -= extra;
    r.paid += extra;
    r.due = r.price - r.paid;
  }
  return rows;
}

async function load(memberId?: number) {
  const db = await getDb();
  const [plans, paid] = await Promise.all([
    db
      .select({
        id: memberships.id,
        memberId: memberships.memberId,
        planName: memberships.planName,
        kind: memberships.kind,
        startDate: memberships.startDate,
        endDate: memberships.endDate,
        price: memberships.price,
        dueDate: memberships.dueDate,
      })
      .from(memberships)
      .where(memberId ? eq(memberships.memberId, memberId) : undefined),
    db
      .select({ memberId: payments.memberId, membershipId: payments.membershipId, total: sql<number>`sum(coalesce(${payments.base}, ${payments.amount}))`.mapWith(Number) })
      .from(payments)
      .where(and(eq(payments.voided, false), memberId ? eq(payments.memberId, memberId) : undefined))
      .groupBy(payments.memberId, payments.membershipId),
  ]);
  return { plans, paid };
}

/** Every plan of one member with what is paid and what is left. */
export async function memberBalances(memberId: number) {
  const { plans, paid } = await load(memberId);
  return balances(plans, paid);
}

const byDate = (a: { dueDate: string | null }, b: { dueDate: string | null }) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999");

/** Every plan that is not fully paid, the earliest promised date first. */
export async function openDues() {
  const db = await getDb();
  const [{ plans, paid }, people] = await Promise.all([
    load(),
    db.select({ id: members.id, name: members.name, code: members.code, phone: members.phone, email: members.email, consentWhatsapp: members.consentWhatsapp, cardToken: members.cardToken }).from(members),
  ]);
  const group = <T extends { memberId: number }>(rows: T[]) => {
    const m = new Map<number, T[]>();
    for (const r of rows) (m.get(r.memberId) ?? m.set(r.memberId, []).get(r.memberId)!).push(r);
    return m;
  };
  const plansOf = group(plans);
  const paidOf = group(paid);
  return people
    .flatMap((member) => balances(plansOf.get(member.id) ?? [], paidOf.get(member.id) ?? []).filter((b) => b.due > 0).map((b) => ({ ...b, member })))
    .sort((a, b) => byDate(a, b) || b.due - a.due);
}
export type OpenDue = Awaited<ReturnType<typeof openDues>>[number];
