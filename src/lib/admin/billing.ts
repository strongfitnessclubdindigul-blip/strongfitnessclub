import "server-only";
import { eq } from "drizzle-orm";
import { getDb, schema } from "../db";
import type { DocType, PayMode } from "../db/schema";
import { getSettings, type BusinessSettings } from "./settings";
import { fyLabel, nextNumber } from "./records";
import { baseUrl, queue, templates } from "./notify";
import { memberBalances } from "./dues";
import { fmtDate, isoDate, payModeLabel, rupees } from "./util";

/** Which document the gym issues, from the GST mode in Settings. */
export function docTypeFor(s: BusinessSettings): DocType {
  return s.gstMode === "regular" ? "tax_invoice" : s.gstMode === "composition" ? "bill_of_supply" : "receipt";
}

export const docTitle: Record<DocType, string> = {
  receipt: "Payment Receipt",
  tax_invoice: "Tax Invoice",
  bill_of_supply: "Bill of Supply",
};

/**
 * Split an amount for the invoice. Only a regular GST registration charges tax:
 * 18% for gym services (SAC 999723), shown as CGST 9% + SGST 9% (intra-state, Tamil Nadu).
 */
export function splitTax(amount: number, s: BusinessSettings) {
  if (s.gstMode !== "regular") return { total: amount, taxable: amount, cgst: 0, sgst: 0 };
  if (s.pricesIncludeGst) {
    const taxable = Math.round(amount / 1.18);
    const tax = amount - taxable;
    const cgst = Math.floor(tax / 2);
    return { total: amount, taxable, cgst, sgst: tax - cgst };
  }
  const cgst = Math.round(amount * 0.09);
  const sgst = Math.round(amount * 0.09);
  return { total: amount + cgst + sgst, taxable: amount, cgst, sgst };
}

export async function createPayment(p: {
  memberId: number;
  membershipId?: number | null;
  amount: number; // paise entered by staff
  mode: PayMode;
  reference?: string | null;
  description: string;
  userId: number;
  validTill?: string | null;
  paidOn?: string | null; // YYYY-MM-DD for a payment entered later
  sendReceipt?: boolean;
}) {
  const db = await getDb();
  const s = await getSettings();
  const docType = docTypeFor(s);
  const tax = splitTax(p.amount, s);
  const now = p.paidOn && p.paidOn !== isoDate() ? new Date(`${p.paidOn}T12:00:00+05:30`) : new Date();
  const fy = fyLabel(now);
  const seq = await nextNumber(`doc:${docType}:${fy}`);
  const prefix = { receipt: "R", tax_invoice: "INV", bill_of_supply: "BOS" }[docType];
  const docNo = `${s.invoicePrefix}/${prefix}/${fy}/${String(seq).padStart(4, "0")}`;

  const [pay] = await db
    .insert(schema.payments)
    .values({
      memberId: p.memberId,
      membershipId: p.membershipId ?? null,
      amount: tax.total,
      base: p.membershipId ? p.amount : 0, // a locker fee must not pay off a plan
      taxable: tax.taxable,
      cgst: tax.cgst,
      sgst: tax.sgst,
      mode: p.mode,
      reference: p.reference || null,
      docType,
      docNo,
      description: p.description,
      receivedBy: p.userId,
      paidAt: now,
    })
    .returning();

  // Receipt to the member (email + WhatsApp, per Settings)
  const m = (await db.select().from(schema.members).where(eq(schema.members.id, p.memberId)).limit(1))[0];
  if (m && p.sendReceipt !== false) {
    const owed = (await memberBalances(m.id)).filter((b) => b.due > 0);
    const next = owed.map((b) => b.dueDate).filter(Boolean).sort()[0];
    const url = `${await baseUrl()}/receipt/${m.cardToken}/${pay.id}`;
    const t = templates.receipt({
      name: m.name,
      docTitle: docTitle[docType],
      docNo,
      amount: rupees(tax.total, { decimals: false }),
      description: p.description,
      mode: payModeLabel[p.mode],
      validTill: p.validTill ? fmtDate(p.validTill) : undefined,
      balance: owed.length ? `${rupees(owed.reduce((t, b) => t + b.due, 0))}${next ? ` by ${fmtDate(next)}` : ""}` : undefined,
      receiptUrl: url,
    });
    if (s.notify.receiptEmail && m.email) await queue({ memberId: m.id, channel: "email", to: m.email, template: "receipt", ...t });
    if (s.notify.receiptWhatsapp && m.consentWhatsapp) await queue({ memberId: m.id, channel: "whatsapp", to: m.phone, template: "receipt", ...t });
  }
  return pay;
}
