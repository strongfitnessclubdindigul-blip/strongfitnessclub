import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { and, eq, lte, sql } from "drizzle-orm";
import { connection } from "next/server";
import { getDb, schema } from "@/lib/db";
import { getSettings } from "@/lib/admin/settings";
import { docTitle } from "@/lib/admin/billing";
import { fmtDate, fmtDateTime, payModeLabel, rupees, rupeesInWords } from "@/lib/admin/util";
import { PrintButton } from "@/components/admin/PrintButton";

export const metadata: Metadata = {
  title: "Receipt",
  robots: { index: false, follow: false },
};

/**
 * Printable receipt / tax invoice / bill of supply. The link (member's secret card
 * token + payment id) is what we send on WhatsApp and email.
 */
export default function ReceiptPage({ params }: PageProps<"/receipt/[token]/[id]">) {
  return (
    <main id="main" className="min-h-dvh bg-[#e9e9e7] px-3 py-8 text-[#111] print:bg-white print:p-0">
      <Suspense fallback={<div className="mx-auto h-[70vh] max-w-2xl rounded-xl bg-white" aria-busy="true" />}>
        <Receipt params={params} />
      </Suspense>
    </main>
  );
}

async function Receipt({ params }: { params: PageProps<"/receipt/[token]/[id]">["params"] }) {
  await connection();
  const { token, id } = await params;
  const payId = Number(id);
  if (!/^[A-Za-z0-9_-]{16,40}$/.test(token) || !Number.isInteger(payId)) notFound();
  const db = await getDb();
  const row = (
    await db
      .select({ p: schema.payments, m: schema.members })
      .from(schema.payments)
      .innerJoin(schema.members, eq(schema.members.id, schema.payments.memberId))
      .where(and(eq(schema.payments.id, payId), eq(schema.members.cardToken, token)))
      .limit(1)
  )[0];
  if (!row) notFound();
  const { p, m } = row;
  const ms = p.membershipId ? (await db.select().from(schema.memberships).where(eq(schema.memberships.id, p.membershipId)).limit(1))[0] : undefined;
  // What was still unpaid on this plan right after this payment
  const paidSoFar = ms
    ? (
        await db
          .select({ t: sql<number>`coalesce(sum(coalesce(${schema.payments.base}, ${schema.payments.amount})), 0)`.mapWith(Number) })
          .from(schema.payments)
          .where(and(eq(schema.payments.membershipId, ms.id), eq(schema.payments.voided, false), lte(schema.payments.id, p.id)))
      )[0].t
    : 0;
  const balance = ms && !p.voided ? Math.max(0, ms.price - paidSoFar) : 0;
  const s = await getSettings();
  const isTax = p.docType === "tax_invoice";
  const dec = { decimals: true };

  return (
    <div className="mx-auto max-w-2xl">
      <article className="rounded-xl bg-white p-6 shadow-sm sm:p-10 print:rounded-none print:shadow-none">
        <header className="flex flex-col justify-between gap-4 border-b border-[#ddd] pb-5 sm:flex-row">
          <div>
            <p className="font-display text-2xl">{s.legalName}</p>
            <p className="mt-1 max-w-xs text-sm text-[#444]">{s.address}</p>
            <p className="text-sm text-[#444]">
              {s.phone} · {s.email}
            </p>
            {s.gstMode !== "none" && s.gstin && <p className="mt-1 text-sm font-semibold">GSTIN: {s.gstin}</p>}
          </div>
          <div className="sm:text-right">
            <h1 className="font-display text-xl uppercase">{docTitle[p.docType]}</h1>
            <p className="mt-1 text-sm">
              No. <span className="font-semibold">{p.docNo}</span>
            </p>
            <p className="text-sm">Date: {fmtDate(p.paidAt)}</p>
            {p.voided && <p className="mt-2 rounded bg-red-100 px-2 py-1 text-sm font-bold text-red-700">CANCELLED</p>}
          </div>
        </header>

        <section className="grid gap-4 py-5 text-sm sm:grid-cols-2">
          <div>
            <p className="text-[#666]">Billed to</p>
            <p className="font-semibold">{m.name}</p>
            <p>Member ID {m.code}</p>
            <p>{m.phone}</p>
            {m.address && <p className="text-[#444]">{m.address}</p>}
          </div>
          <div className="sm:text-right">
            <p className="text-[#666]">Payment</p>
            <p>
              {payModeLabel[p.mode]}
              {p.reference ? ` · Ref ${p.reference}` : ""}
            </p>
            <p>Received {fmtDateTime(p.paidAt)}</p>
            {isTax && <p>Place of supply: Tamil Nadu (33)</p>}
          </div>
        </section>

        <table className="w-full border-y border-[#ddd] text-sm">
          <thead>
            <tr className="text-left text-[#666]">
              <th className="py-2 pr-2 font-medium">Description</th>
              {isTax && <th className="py-2 pr-2 font-medium">SAC</th>}
              <th className="py-2 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-t border-[#eee] align-top">
              <td className="py-3 pr-2">
                {p.description}
                {ms && (
                  <span className="block text-[#666]">
                    {ms.planName}: {fmtDate(ms.startDate)} – {fmtDate(ms.endDate)}
                  </span>
                )}
              </td>
              {isTax && <td className="py-3 pr-2">{s.sacCode}</td>}
              <td className="py-3 text-right tabular-nums">{rupees(p.taxable, dec)}</td>
            </tr>
          </tbody>
        </table>

        <dl className="ml-auto mt-4 w-full max-w-xs space-y-1 text-sm">
          {isTax && (
            <>
              <div className="flex justify-between">
                <dt>Taxable value</dt>
                <dd className="tabular-nums">{rupees(p.taxable, dec)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>CGST 9%</dt>
                <dd className="tabular-nums">{rupees(p.cgst, dec)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>SGST 9%</dt>
                <dd className="tabular-nums">{rupees(p.sgst, dec)}</dd>
              </div>
            </>
          )}
          <div className="flex justify-between border-t border-[#ddd] pt-2 text-base font-bold">
            <dt>Total received</dt>
            <dd className="tabular-nums">{rupees(p.amount, dec)}</dd>
          </div>
        </dl>
        <p className="mt-3 text-sm text-[#444]">{rupeesInWords(p.amount)}</p>
        {ms && balance > 0 && (
          <p className="mt-3 rounded border border-[#ddd] px-3 py-2 text-sm">
            Plan price {rupees(ms.price)}, paid so far {rupees(paidSoFar)}. <strong>Balance {rupees(balance)}</strong>
            {ms.dueDate ? `, to be paid by ${fmtDate(ms.dueDate)}.` : "."}
          </p>
        )}

        <footer className="mt-8 border-t border-[#ddd] pt-4 text-xs text-[#555]">
          {p.docType === "bill_of_supply" && <p>Composition taxable person, not eligible to collect tax on supplies.</p>}
          {p.docType === "receipt" && <p>This is a payment receipt. The business is not registered under GST.</p>}
          <p className="mt-1">Fees once paid are non-refundable and memberships are non-transferable. This is a computer-generated document and needs no signature.</p>
        </footer>
      </article>
      <div className="mt-4 flex justify-center print:hidden">
        <PrintButton label="Print / save as PDF" className="btn bg-[#111] text-white hover:bg-[#333]" />
      </div>
    </div>
  );
}
