"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { audit } from "@/lib/admin/records";
import { canFillSheet } from "@/lib/admin/pt";
import { fmtDate, isoDate } from "@/lib/admin/util";

type Result = { error?: string; ok?: string } | undefined;
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const S = schema.ptSessions;

/**
 * Trainer absent = one extra day for the member. Member absent = no extra day.
 * The end date is always recalculated from the sheet, so correcting an entry corrects the date too.
 */
async function recountExtraDays(membershipId: number) {
  const db = await getDb();
  await db.execute(sql`
    update memberships m
    set end_date = m.end_date + (x.n - m.extended_days), extended_days = x.n
    from (select count(*)::int as n from pt_sessions where membership_id = ${membershipId} and trainer_present = false) x
    where m.id = ${membershipId} and m.kind = 'pt' and m.stopped_at is null`);
  return (await db.select().from(schema.memberships).where(eq(schema.memberships.id, membershipId)).limit(1))[0];
}

export async function savePtDay(membershipId: number, _: Result, f: FormData): Promise<Result> {
  const me = await requireUser();
  const db = await getDb();
  const ms = (await db.select().from(schema.memberships).where(and(eq(schema.memberships.id, membershipId), eq(schema.memberships.kind, "pt"))).limit(1))[0];
  if (!ms) return { error: "Personal training not found." };
  if (!canFillSheet(me, ms)) return { error: "Only the assigned trainer or the owner can fill this sheet." };
  const day = str(f, "day");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return { error: "Pick a valid date." };
  if (day > isoDate()) return { error: "You can't fill a future day." };
  if (day < ms.startDate || day > ms.endDate) return { error: `This training runs from ${fmtDate(ms.startDate)} to ${fmtDate(ms.endDate)}.` };
  const trainer = str(f, "trainer");
  const member = str(f, "member");
  if (!["yes", "no"].includes(trainer) || !["yes", "no"].includes(member)) return { error: "Mark whether the trainer and the member came." };
  const held = trainer === "yes" && member === "yes";
  const time = (k: string) => (held && /^\d{2}:\d{2}$/.test(str(f, k)) ? str(f, k) : null);
  const startTime = time("startTime");
  const endTime = time("endTime");
  const workout = held ? str(f, "workout").slice(0, 2000) : "";
  if (held && !workout) return { error: "Write what the member trained today." };
  if (startTime && endTime && endTime <= startTime) return { error: "End time must be after the start time." };

  const values = {
    trainerId: ms.trainerId,
    trainerPresent: trainer === "yes",
    memberPresent: member === "yes",
    startTime,
    endTime,
    workout: workout || null,
    nextWorkout: str(f, "nextWorkout").slice(0, 2000) || null,
    notes: str(f, "notes").slice(0, 1000) || null,
    byUser: me.id,
    updatedAt: new Date(),
  };
  await db
    .insert(S)
    .values({ membershipId, memberId: ms.memberId, day, ...values })
    .onConflictDoUpdate({ target: [S.membershipId, S.day], set: values });
  const after = await recountExtraDays(membershipId);
  await audit(me.id, "save_pt_day", "membership", membershipId, { day, trainer, member });
  revalidatePath(`/admin/pt/${membershipId}`);
  const moved = after && after.endDate !== ms.endDate ? ` Personal training now ends on ${fmtDate(after.endDate)}.` : "";
  return { ok: `${fmtDate(day)} saved.${moved}` };
}

/** Owner only: clear a day filled by mistake. */
export async function deletePtDay(membershipId: number, day: string) {
  const me = await requireUser();
  if (me.role !== "owner") return;
  const db = await getDb();
  await db.delete(S).where(and(eq(S.membershipId, membershipId), eq(S.day, day)));
  await recountExtraDays(membershipId);
  await audit(me.id, "delete_pt_day", "membership", membershipId, { day });
  revalidatePath(`/admin/pt/${membershipId}`);
}
