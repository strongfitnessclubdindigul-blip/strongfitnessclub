import { and, asc, eq, gte, lt } from "drizzle-orm";
import { getUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { addDays, isoDate, istStart, payModeLabel } from "@/lib/admin/util";
import { docTitle } from "@/lib/admin/billing";

/** Owner-only CSV export (opens in Excel / Google Sheets) for the accountant / GST filing. */
export async function GET(req: Request) {
  const me = await getUser();
  if (!me || me.role !== "owner") return new Response("Not allowed", { status: 403 });
  const url = new URL(req.url);
  const isD = (v: string | null): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const today = isoDate();
  const from = isD(url.searchParams.get("from")) ? url.searchParams.get("from")! : `${today.slice(0, 8)}01`;
  const to = isD(url.searchParams.get("to")) ? url.searchParams.get("to")! : today;
  const mode = url.searchParams.get("mode");

  const db = await getDb();
  const rows = await db
    .select({ p: schema.payments, name: schema.members.name, code: schema.members.code })
    .from(schema.payments)
    .innerJoin(schema.members, eq(schema.members.id, schema.payments.memberId))
    .where(
      and(
        gte(schema.payments.paidAt, istStart(from)),
        lt(schema.payments.paidAt, istStart(addDays(to, 1))),
        mode && ["cash", "upi", "card", "bank"].includes(mode) ? eq(schema.payments.mode, mode as "cash") : undefined,
      ),
    )
    .orderBy(asc(schema.payments.paidAt));

  const cell = (v: unknown) => {
    const s = String(v ?? "");
    // Quote everything; neutralise spreadsheet formulas
    return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
  };
  const money = (p: number) => (p / 100).toFixed(2);
  const header = ["Date", "Document type", "Document no", "Member ID", "Member", "Description", "Mode", "Reference", "Taxable", "CGST", "SGST", "Total", "Cancelled"];
  const lines = rows.map(({ p, name, code }) =>
    [
      new Date(p.paidAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
      docTitle[p.docType],
      p.docNo,
      code,
      name,
      p.description,
      payModeLabel[p.mode],
      p.reference ?? "",
      money(p.taxable),
      money(p.cgst),
      money(p.sgst),
      money(p.amount),
      p.voided ? `Yes: ${p.voidReason ?? ""}` : "No",
    ]
      .map(cell)
      .join(","),
  );
  const csv = "﻿" + [header.map(cell).join(","), ...lines].join("\r\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="payments-${from}-to-${to}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
