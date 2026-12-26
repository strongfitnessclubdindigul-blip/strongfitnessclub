"use server";

import { and, eq, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import QRCode from "qrcode";
import { getDb, schema } from "@/lib/db";
import { can, getUser, requireUser } from "@/lib/auth";
import { audit } from "@/lib/admin/records";
import { baseUrl } from "@/lib/admin/notify";
import { deskCode, deskCodeValid, gymPlanOf, markAttendance, memberFromQr, type MarkResult } from "@/lib/admin/attendance";
import { fmtDate, fmtTime, type MemberStatus } from "@/lib/admin/util";

type Result = { error?: string; ok?: string } | undefined;
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const said = (r: MarkResult) => (r.state === "in" ? `checked in at ${fmtTime(r.at)}` : r.state === "out" ? `left at ${fmtTime(r.at)}` : `already marked at ${fmtTime(r.at)}`);

/* ───────────── Front desk (owner + staff) ───────────── */

export type ScanResult = { error?: string; member?: { id: number; name: string; code: string; photo: string | null; status: MemberStatus; plan: string; state: MarkResult["state"]; text: string } };

/** Camera scan ("SFC:…") or a typed Member ID / mobile number. */
export async function checkInMember(input: string): Promise<ScanResult> {
  const me = await requireUser();
  if (!can.runFrontDesk(me.role)) return { error: "Only the front desk can mark attendance." };
  const text = input.trim();
  if (!text) return { error: "Type a Member ID or mobile number." };
  const scanned = text.startsWith("SFC:");
  let m = scanned ? await memberFromQr(text) : null;
  if (!scanned) {
    const db = await getDb();
    const digits = text.replace(/\D/g, "");
    const code = /^\d{1,4}$/.test(text) ? `SFC-${text.padStart(4, "0")}` : text.toUpperCase();
    const found = await db
      .select()
      .from(schema.members)
      .where(or(eq(schema.members.code, code), digits.length >= 10 ? sql`right(regexp_replace(${schema.members.phone}, '\\D', '', 'g'), 10) = ${digits.slice(-10)}` : undefined))
      .limit(5);
    if (found.length > 1) return { error: `${found.length} members share this number: ${found.map((x) => `${x.name} (${x.code})`).join(", ")}. Type the Member ID.` };
    m = found[0] ?? null;
  }
  if (!m) return { error: scanned ? "This QR is not a valid membership card." : "No member with that ID or mobile number." };
  const plan = await gymPlanOf(m.id);
  const r = await markAttendance({ memberId: m.id }, scanned ? "scan" : "manual", me.id);
  revalidatePath("/admin/attendance");
  return {
    member: {
      id: m.id,
      name: m.name,
      code: m.code,
      photo: m.photo,
      status: plan.status,
      plan: plan.endDate ? `${plan.planName}, ${plan.status === "expired" ? "ended" : "valid till"} ${fmtDate(plan.endDate)}` : "No gym plan",
      state: r.state,
      text: said(r),
    },
  };
}

export async function markStaff(userId: number, what: "in" | "out") {
  const me = await requireUser();
  if (!can.runFrontDesk(me.role)) return;
  const db = await getDb();
  const u = (await db.select({ id: schema.users.id }).from(schema.users).where(and(eq(schema.users.id, userId), eq(schema.users.active, true))).limit(1))[0];
  if (!u) return;
  if (what === "in") await markAttendance({ userId }, "manual", me.id);
  else await db.update(schema.attendance).set({ outAt: new Date() }).where(and(eq(schema.attendance.userId, userId), eq(schema.attendance.day, sql`(now() at time zone 'Asia/Kolkata')::date`)));
  await audit(me.id, `staff_${what}`, "attendance", userId);
  revalidatePath("/admin/attendance");
}

/** Owner / staff: remove an entry marked by mistake. */
export async function removeAttendance(id: number) {
  const me = await requireUser();
  if (!can.runFrontDesk(me.role)) return;
  const db = await getDb();
  const [row] = await db.delete(schema.attendance).where(eq(schema.attendance.id, id)).returning();
  if (row) await audit(me.id, "delete", "attendance", id, { memberId: row.memberId, userId: row.userId, day: row.day });
  revalidatePath("/admin/attendance");
}

/** The QR shown on the front-desk screen; the page asks for a new one every 45 seconds. */
export async function deskQr(): Promise<{ svg: string } | { error: string }> {
  const me = await getUser();
  if (!me || !can.runFrontDesk(me.role)) return { error: "Signed out. Sign in again to show the QR." };
  const url = `${await baseUrl()}/checkin?c=${await deskCode()}`;
  return { svg: await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#0a0a0a", light: "#ffffff" } }) };
}

/* ───────────── Self check-in on the person's own phone (public page) ───────────── */

const MEMBER_COOKIE = "sfc_member"; // card token; only used to recognise the member's phone at check-in
const EXPIRED = "This QR has changed. Please scan the one on the screen again.";

export async function selfCheckIn(code: string, _: Result, f: FormData): Promise<Result> {
  if (!(await deskCodeValid(code))) return { error: EXPIRED };
  const jar = await cookies();
  const db = await getDb();
  const known = jar.get(MEMBER_COOKIE)?.value;
  let m = f.get("known") === "on" && known ? (await db.select().from(schema.members).where(eq(schema.members.cardToken, known)).limit(1))[0] : undefined;
  if (!m) {
    const id = str(f, "code").toUpperCase();
    const phone = str(f, "phone").replace(/\D/g, "").slice(-10);
    if (!id || phone.length !== 10) return { error: "Enter your Member ID and mobile number." };
    const memberCode = /^\d{1,4}$/.test(id) ? `SFC-${id.padStart(4, "0")}` : id;
    m = (
      await db
        .select()
        .from(schema.members)
        .where(and(eq(schema.members.code, memberCode), sql`right(regexp_replace(${schema.members.phone}, '\\D', '', 'g'), 10) = ${phone}`))
        .limit(1)
    )[0];
    if (!m) return { error: "Member ID and mobile number don't match. Check your card or ask the front desk." };
  }
  const plan = await gymPlanOf(m.id);
  if (plan.status === "expired" || plan.status === "none") return { error: `Hi ${m.name}, ${plan.status === "expired" ? `your plan ended on ${fmtDate(plan.endDate)}` : "you have no active plan"}. Please see the front desk.` };
  const r = await markAttendance({ memberId: m.id }, "self", null);
  jar.set(MEMBER_COOKIE, m.cardToken, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/checkin", maxAge: 400 * 86400 });
  revalidatePath("/admin/attendance");
  return { ok: `${m.name}, ${said(r)}. Plan valid till ${fmtDate(plan.endDate)}.` };
}

export async function forgetMember() {
  (await cookies()).delete({ name: MEMBER_COOKIE, path: "/checkin" });
  revalidatePath("/checkin");
}

export async function staffSelfCheckIn(code: string, _: Result): Promise<Result> {
  const me = await getUser();
  if (!me) return { error: "Sign in to the admin first, then scan again." };
  if (!(await deskCodeValid(code))) return { error: EXPIRED };
  const r = await markAttendance({ userId: me.id }, "self", null);
  revalidatePath("/admin/attendance");
  return { ok: `${me.name}, ${said(r)}.` };
}
