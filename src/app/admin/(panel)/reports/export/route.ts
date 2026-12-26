import { and, asc, eq, gte, lt, sql } from "drizzle-orm";
import { getUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { audit } from "@/lib/admin/records";
import { csvResponse } from "@/lib/admin/csv";
import { duesList, monthRange } from "@/lib/admin/reports";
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
        m: { code: M.code, name: M.name, phone: M.phone, email: M.email, gender: M.gender, dob: M.dob, address: M.address, batch: M.batch, createdAt: M.createdAt },
        endDate: sql<string | null>`(select max(ms.end_date)::text from memberships ms where ms.member_id = ${M.id} and ms.kind = 'membership')`,
      })
      .from(M)
      .orderBy(asc(M.id));
    await audit(me.id, "export", "member", undefined, { rows: rows.length });
    return csvResponse(
      `members-${today}.csv`,
      ["Member ID", "Name", "Mobile", "Email", "Gender", "Date of birth", "Address", "Batch", "Joined", "Plan ends", "Status"],
      rows.map(({ m, endDate }) => [m.code, m.name, m.phone, m.email, m.gender, m.dob, m.address, m.batch, fmtDate(m.createdAt), endDate, statusLabel[statusFor(endDate, today)]]),
    );
  }
  if (type === "dues") {
    const rows = await duesList();
    return csvResponse(`balance-due-${today}.csv`, ["Member ID", "Name", "Mobile", "Balance due"], rows.map((r) => [r.code, r.name, r.phone, (r.due / 100).toFixed(2)]));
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
