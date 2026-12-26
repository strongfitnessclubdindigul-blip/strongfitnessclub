import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { and, desc, eq, gte, lt } from "drizzle-orm";
import { can, requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { docTitle } from "@/lib/admin/billing";
import { addDays, fmtDateTime, isoDate, istStart, payModeLabel, rupees } from "@/lib/admin/util";
import { PageTitle } from "@/components/admin/PageTitle";
import { inputCls } from "@/components/admin/styles";

export const metadata = { title: "Payments" };

export default function PaymentsPage({ searchParams }: PageProps<"/admin/payments">) {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-white/5" aria-busy="true" />}>
      <Payments searchParams={searchParams} />
    </Suspense>
  );
}

async function Payments({ searchParams }: { searchParams: PageProps<"/admin/payments">["searchParams"] }) {
  const me = await requireUser();
  if (!can.takePayments(me.role)) redirect("/admin?denied=1");
  const sp = await searchParams;
  const today = isoDate();
  const isD = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
  // Staff see today by default; the owner sees this month
  const from = isD(sp.from) ? sp.from : can.seeSales(me.role) ? `${today.slice(0, 8)}01` : today;
  const to = isD(sp.to) ? sp.to : today;
  const mode = typeof sp.mode === "string" && ["cash", "upi", "card", "bank"].includes(sp.mode) ? sp.mode : "";

  const db = await getDb();
  const rows = await db
    .select({ p: schema.payments, name: schema.members.name, code: schema.members.code, token: schema.members.cardToken, by: schema.users.name })
    .from(schema.payments)
    .innerJoin(schema.members, eq(schema.members.id, schema.payments.memberId))
    .leftJoin(schema.users, eq(schema.users.id, schema.payments.receivedBy))
    .where(
      and(
        gte(schema.payments.paidAt, istStart(from)),
        lt(schema.payments.paidAt, istStart(addDays(to, 1))),
        mode ? eq(schema.payments.mode, mode as "cash") : undefined,
      ),
    )
    .orderBy(desc(schema.payments.paidAt))
    .limit(1000);

  const valid = rows.filter((r) => !r.p.voided);
  const total = valid.reduce((s, r) => s + r.p.amount, 0);
  const tax = valid.reduce((s, r) => s + r.p.cgst + r.p.sgst, 0);
  const byMode = Object.entries(
    valid.reduce<Record<string, number>>((acc, r) => ((acc[r.p.mode] = (acc[r.p.mode] ?? 0) + r.p.amount), acc), {}),
  );
  const csvHref = `/admin/payments/export?from=${from}&to=${to}${mode ? `&mode=${mode}` : ""}`;

  return (
    <>
      <PageTitle
        title="Payments"
        sub={`${valid.length} payment${valid.length === 1 ? "" : "s"} · ${rupees(total)}${tax ? ` · GST ${rupees(tax, { decimals: true })}` : ""}`}
        actions={
          <>
            <Link href="/admin/payments/new" className="btn btn-primary">
              + Add payment
            </Link>
            <Link href="/admin/payments/dues" className="btn btn-secondary">
              Balance to collect
            </Link>
            {can.seeSales(me.role) && (
              <a href={csvHref} className="btn btn-secondary">
                Download Excel (CSV)
              </a>
            )}
          </>
        }
      />

      <form className="grid gap-3 rounded-2xl border border-line bg-card p-4 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
        <label>
          <span className="text-sm text-muted">From</span>
          <input type="date" name="from" defaultValue={from} max={today} className={inputCls} />
        </label>
        <label>
          <span className="text-sm text-muted">To</span>
          <input type="date" name="to" defaultValue={to} max={today} className={inputCls} />
        </label>
        <label>
          <span className="text-sm text-muted">Mode</span>
          <select name="mode" defaultValue={mode} className={inputCls}>
            <option value="">All</option>
            <option value="cash">Cash</option>
            <option value="upi">UPI</option>
            <option value="card">Card</option>
            <option value="bank">Bank transfer</option>
          </select>
        </label>
        <button type="submit" className="btn btn-primary">
          Show
        </button>
      </form>

      {byMode.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2 text-sm">
          {byMode.map(([m, v]) => (
            <li key={m} className="rounded-md border border-line px-3 py-1.5">
              {payModeLabel[m as keyof typeof payModeLabel]} <span className="font-semibold tabular-nums">{rupees(v)}</span>
            </li>
          ))}
        </ul>
      )}

      {rows.length === 0 ? (
        <p className="mt-8 rounded-2xl border border-dashed border-line p-10 text-center text-muted">No payments in this period.</p>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-2xl border border-line bg-card">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="text-left text-subtle">
              <tr>
                {["Date", "Member", "For", "Mode", "Document", "Taken by", "Amount"].map((h) => (
                  <th key={h} className={`px-4 py-3 font-medium ${h === "Amount" ? "text-right" : ""}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ p, name, code, token, by }) => (
                <tr key={p.id} className={`border-t border-line ${p.voided ? "text-subtle line-through" : ""}`}>
                  <td className="px-4 py-3 whitespace-nowrap">{fmtDateTime(p.paidAt)}</td>
                  <td className="px-4 py-3">
                    <Link href={`/admin/members/${p.memberId}`} className="hover:text-brand">
                      {name}
                    </Link>
                    <span className="block text-xs text-subtle">{code}</span>
                  </td>
                  <td className="max-w-[220px] px-4 py-3">{p.description}</td>
                  <td className="px-4 py-3">{payModeLabel[p.mode]}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <a href={`/receipt/${token}/${p.id}`} target="_blank" rel="noopener noreferrer" className="hover:text-brand">
                      {p.docNo}
                    </a>
                    <span className="block text-xs text-subtle">{docTitle[p.docType]}</span>
                  </td>
                  <td className="px-4 py-3">{by ?? "–"}</td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums">{rupees(p.amount, { decimals: p.amount % 100 !== 0 })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
