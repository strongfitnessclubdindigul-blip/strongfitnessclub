import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { and, asc, desc, eq } from "drizzle-orm";
import { can, requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { memberBalances } from "@/lib/admin/dues";
import { listMembers } from "@/lib/admin/queries";
import { addDays, fmtDate, isoDate, rupees, statusClass, statusLabel } from "@/lib/admin/util";
import { recordPayment, renewMembership } from "../../../_actions/members";
import { ActionForm } from "@/components/admin/ActionForm";
import { BalancePaymentFields, PlanPaymentFields } from "@/components/admin/FormParts";
import { PageTitle } from "@/components/admin/PageTitle";
import { inputCls } from "@/components/admin/styles";

export const metadata = { title: "Add payment" };

type Search = PageProps<"/admin/payments/new">["searchParams"];

export default function NewPaymentPage({ searchParams }: PageProps<"/admin/payments/new">) {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-white/5" aria-busy="true" />}>
      <NewPayment searchParams={searchParams} />
    </Suspense>
  );
}

async function NewPayment({ searchParams }: { searchParams: Search }) {
  const me = await requireUser();
  if (!can.takePayments(me.role)) redirect("/admin?denied=1");
  const sp = await searchParams;
  const id = Number(sp.member);
  const q = typeof sp.q === "string" ? sp.q : "";
  const db = await getDb();
  const M = schema.members;
  const [m] =
    Number.isInteger(id) && id > 0 && id <= 2147483647
      ? await db.select({ id: M.id, name: M.name, code: M.code, phone: M.phone, fixedPrice: M.fixedPrice, fixedPlanId: M.fixedPlanId, fixedNote: M.fixedNote }).from(M).where(eq(M.id, id)).limit(1)
      : [];

  if (!m) {
    const rows = (await listMembers({ q })).slice(0, 30);
    return (
      <div className="max-w-3xl">
        <PageTitle title="Add payment" sub="Choose the member first." />
        <form className="flex flex-col gap-3 sm:flex-row" role="search">
          <label className="flex-1">
            <span className="sr-only">Search members</span>
            <input name="q" defaultValue={q} autoFocus placeholder="Name, mobile or member ID" className={`${inputCls} !mt-0`} />
          </label>
          <button type="submit" className="btn btn-secondary">
            Search
          </button>
        </form>
        {rows.length === 0 ? (
          <p className="mt-6 text-muted">No members match this search.</p>
        ) : (
          <ul className="mt-4 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
            {rows.map((r) => (
              <li key={r.id}>
                <Link href={`/admin/payments/new?member=${r.id}`} className="flex min-h-14 items-center justify-between gap-3 px-4 py-2 hover:bg-white/[0.03]">
                  <span>
                    <span className="font-medium">{r.name}</span>{" "}
                    <span className="text-sm text-subtle">
                      {r.code} · {r.phone}
                    </span>
                  </span>
                  <span className={`shrink-0 rounded-md px-2 py-1 text-xs font-semibold ${statusClass[r.status]}`}>{statusLabel[r.status]}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  const today = isoDate();
  const [plans, [latest], bal] = await Promise.all([
    db.select().from(schema.plans).where(and(eq(schema.plans.active, true), eq(schema.plans.kind, "membership"))).orderBy(asc(schema.plans.sort)),
    db.select({ endDate: schema.memberships.endDate }).from(schema.memberships).where(and(eq(schema.memberships.memberId, m.id), eq(schema.memberships.kind, "membership"))).orderBy(desc(schema.memberships.endDate)).limit(1),
    memberBalances(m.id),
  ]);
  const unpaid = bal.filter((b) => b.due > 0);
  const nextStart = latest && latest.endDate >= today ? addDays(latest.endDate, 1) : today;
  const box = "rounded-2xl border border-line bg-card p-5";
  const noReceipt = (
    <label className="flex min-h-11 items-center gap-3 text-sm">
      <input type="checkbox" name="noReceipt" className="h-5 w-5 accent-[#ffc72c]" />
      Don&apos;t send the receipt to the member
    </label>
  );

  return (
    <>
      <PageTitle
        title={`Payment from ${m.name}`}
        sub={`${m.code} · ${m.phone} · ${latest ? `plan till ${fmtDate(latest.endDate)}` : "no plan yet"}`}
        actions={
          <>
            <Link href="/admin/payments/new" className="btn btn-secondary">
              Other member
            </Link>
            <Link href={`/admin/members/${m.id}`} className="btn btn-secondary">
              Member page
            </Link>
          </>
        }
      />
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <section className={box}>
          <h2 className="font-semibold">New plan or renewal</h2>
          <p className="mt-1 mb-4 text-sm text-subtle">Choose the dates, the price and how much is paid now.</p>
          <ActionForm action={renewMembership.bind(null, m.id)} submitLabel="Save payment" className="space-y-4">
            <PlanPaymentFields
              plans={plans.map((p) => ({ id: p.id, name: p.name, months: p.months, price: p.price, kind: p.kind }))}
              defaultStart={nextStart}
              today={today}
              fixed={m.fixedPrice != null && m.fixedPlanId ? { planId: m.fixedPlanId, price: m.fixedPrice, note: m.fixedNote } : null}
            />
            {noReceipt}
          </ActionForm>
        </section>
        <section className={box}>
          <h2 className="font-semibold">{unpaid.length ? `Pay the balance (${rupees(unpaid.reduce((s, b) => s + b.due, 0))})` : "Other payment"}</h2>
          <p className="mt-1 mb-4 text-sm text-subtle">{unpaid.length ? "In full or in part." : "Nothing is pending. Use this for anything that is not a plan."}</p>
          <ActionForm action={recordPayment.bind(null, m.id)} submitLabel="Save payment">
            <BalancePaymentFields today={today} plans={unpaid.map((b) => ({ id: b.membershipId, label: `${b.planName} (${fmtDate(b.startDate)})`, due: b.due }))} />
            {noReceipt}
          </ActionForm>
        </section>
      </div>
    </>
  );
}
