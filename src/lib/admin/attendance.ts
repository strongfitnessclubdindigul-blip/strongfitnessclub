import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { getDb, schema } from "../db";
import type { AttendanceMethod } from "../db/schema";
import { isoDate, statusFor, type MemberStatus } from "./util";

const { attendance, members, memberships, settings } = schema;

/** A second scan counts as "leaving" only after this long, so a double scan is harmless. */
const OUT_AFTER_MIN = 20;

export type MarkResult = { state: "in" | "out" | "already"; at: Date };

/** First scan of the day = arrived. A later scan = left. One row per person per day. */
export async function markAttendance(who: { memberId: number } | { userId: number }, method: AttendanceMethod, byUser: number | null): Promise<MarkResult> {
  const db = await getDb();
  const day = isoDate();
  const now = new Date();
  const [added] = await db
    .insert(attendance)
    .values({ ...who, day, inAt: now, method, byUser })
    .onConflictDoNothing()
    .returning();
  if (added) return { state: "in", at: added.inAt };
  const mine = "memberId" in who ? eq(attendance.memberId, who.memberId) : eq(attendance.userId, who.userId);
  const row = (await db.select().from(attendance).where(and(mine, eq(attendance.day, day))).limit(1))[0];
  const last = row.outAt ?? row.inAt;
  if (now.getTime() - last.getTime() < OUT_AFTER_MIN * 60_000) return { state: "already", at: last };
  await db.update(attendance).set({ outAt: now }).where(eq(attendance.id, row.id));
  return { state: "out", at: now };
}

/** Gym plan status shown at check-in. */
export async function gymPlanOf(memberId: number): Promise<{ status: MemberStatus; endDate: string | null; planName: string | null }> {
  const db = await getDb();
  const ms = (
    await db
      .select({ endDate: memberships.endDate, planName: memberships.planName })
      .from(memberships)
      .where(and(eq(memberships.memberId, memberId), eq(memberships.kind, "membership")))
      .orderBy(desc(memberships.endDate))
      .limit(1)
  )[0];
  return { status: statusFor(ms?.endDate, isoDate()), endDate: ms?.endDate ?? null, planName: ms?.planName ?? null };
}

/** The member card QR holds "SFC:<Member ID>:<card token>". */
export async function memberFromQr(text: string) {
  const m = /^SFC:(SFC-\d+):([A-Za-z0-9_-]{16,40})$/.exec(text.trim());
  if (!m) return null;
  const db = await getDb();
  return (await db.select().from(members).where(and(eq(members.code, m[1]), eq(members.cardToken, m[2]))).limit(1))[0] ?? null;
}

/* ───────────── Front-desk QR: changes every minute, so a photo of it can't be used from home ───────────── */

const STEP_MS = 60_000;
const VALID_STEPS = 4;

async function secret() {
  const db = await getDb();
  const read = async () => (await db.select().from(settings).where(eq(settings.key, "checkin_secret")).limit(1))[0]?.value as string | undefined;
  const saved = await read();
  if (saved) return saved;
  await db.insert(settings).values({ key: "checkin_secret", value: randomBytes(24).toString("hex") }).onConflictDoNothing();
  return (await read())!;
}
const sign = (key: string, step: number) => createHmac("sha256", key).update(`checkin:${step}`).digest("base64url").slice(0, 16);

export async function deskCode() {
  const step = Math.floor(Date.now() / STEP_MS);
  return `${step.toString(36)}.${sign(await secret(), step)}`;
}

export async function deskCodeValid(code: string) {
  const [s, sig] = code.split(".");
  const step = parseInt(s ?? "", 36);
  const age = Math.floor(Date.now() / STEP_MS) - step;
  if (!sig || !Number.isInteger(step) || age < 0 || age > VALID_STEPS) return false;
  const expected = Buffer.from(sign(await secret(), step));
  const got = Buffer.from(sig);
  return expected.length === got.length && timingSafeEqual(expected, got);
}
