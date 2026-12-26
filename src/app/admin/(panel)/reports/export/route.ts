import { and, asc, eq, gte, lt, sql } from "drizzle-orm";
import { getUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { audit } from "@/lib/admin/records";
import { csvResponse } from "@/lib/admin/csv";
import { openDues } from "@/lib/admin/dues";
import { monthRange } from "@/lib/admin/reports";
import { fmtDate, fmtTime, isoDate, statusFor, statusLabel } from "@/lib/admin/util";

/** Owner-only downloads: ?type=members | dues | attendance | team (&month=YYYY-MM). */
export async function GET(req: Request) {
  const me = await getUser();
  if (!me || me.role !== "owner") return new Response("Not allowed", { status: 403 });
  const url = new URL(req.url);
  const type = url.searchParams.get("type");
  const today = isoDate();
  const m = url.searchParams.get("month") ?? "";
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(m) ? m : today.slice(0, 7);
  const { from, next } = monthRange(month);
  const db = await getDb();
  const M = schema.members;
  const A = schema.attendance;

  if (type === "members") {
    const rows = await db
      .select({
        m: { code: M.code, name: M.name, phone: M.phone, email: M.email, altPhone: M.altPhone, gender: M.gender, dob: M.dob, address: M.address, batch: M.batch, createdAt: M.createdAt, e1: M.emergencyName, e1p: M.emergencyPhone, e2: M.emergency2Name, e2p: M.emergency2Phone, extra: M.extra },
        endDate: sql<string | null>`(select max(ms.end_date)::text from memberships ms where ms.member_id = ${M.id} and ms.kind = 'membership')`,
      })
      .from(M)
      .orderBy(asc(M.id));
    await audit(me.id, "export", "member", undefined, { rows: rows.length });
    return csvResponse(
      `members-${today}.csv`,
      ["Member ID", "Name", "Mobile", "Email", "Gender", "Date of birth", "Address", "Batch", "Joined", "Plan ends", "Status", "Other number", "Emergency 1", "Emergency 2", "More details"],
      rows.map(({ m, endDate }) => [m.code, m.name, m.phone, m.email, m.gender, m.dob, m.address, m.batch, fmtDate(m.createdAt), endDate, statusLabel[statusFor(endDate, today)], m.altPhone, [m.e1, m.e1p].filter(Boolean).join(" "), [m.e2, m.e2p].filter(Boolean).join(" "), (m.extra ?? []).map((x) => `${x.label}: ${x.value}`).join("; ")]),
    );
  }
  if (type === "dues") {
    const rows = await openDues();
    const rs = (n: number) => (n / 100).toFixed(2);
    return csvResponse(
      `balance-due-${today}.csv`,
      ["Member ID", "Name", "Mobile", "Plan", "From", "To", "Price", "Paid", "Balance due", "Pay by"],
      rows.map((r) => [r.member.code, r.member.name, r.member.phone, r.planName, r.startDate, r.endDate, rs(r.price), rs(r.paid), rs(r.due), r.dueDate]),
    );
  }
  if (type === "attendance") {
    const rows = await db
      .select({ day: A.day, inAt: A.inAt, outAt: A.outAt, code: M.code, name: M.name })
      .from(A)
      .innerJoin(M, eq(M.id, A.memberId))
      .where(and(gte(A.day, from), lt(A.day, next)))
      .orderBy(asc(A.day), asc(A.inAt));
    return csvResponse(`member-attendance-${month}.csv`, ["Date", "Member ID", "Name", "In", "Out"], rows.map((r) => [r.day, r.code, r.name, fmtTime(r.inAt), r.outAt ? fmtTime(r.outAt) : ""]));
  }
  if (type === "team") {
    const U = schema.users;
    const rows = await db
      .select({ day: A.day, inAt: A.inAt, outAt: A.outAt, name: U.name, role: U.role })
      .from(A)
      .innerJoin(U, eq(U.id, A.userId))
      .where(and(gte(A.day, from), lt(A.day, next)))
      .orderBy(asc(A.day), asc(U.name));
    return csvResponse(`team-attendance-${month}.csv`, ["Date", "Name", "Role", "In", "Out"], rows.map((r) => [r.day, r.name, r.role, fmtTime(r.inAt), r.outAt ? fmtTime(r.outAt) : ""]));
  }
  return new Response("Unknown report", { status: 400 });
}
