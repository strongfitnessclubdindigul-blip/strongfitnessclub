"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema } from "@/lib/db";
import { can, requireUser } from "@/lib/auth";
import type { WorkoutDay, WorkoutLevel, WorkoutPeriod } from "@/lib/db/schema";
import { isDate, opt, str } from "@/lib/admin/form";
import { audit } from "@/lib/admin/records";
import { baseUrl, queue } from "@/lib/admin/notify";
import { daysIn, isRest, levelLabel, muscleNames, periodLabel, weekText } from "@/lib/admin/workout";
import { fmtDate } from "@/lib/admin/util";
import { gym } from "@/data/gym";

type Result = { error?: string; ok?: string } | undefined;
const W = schema.workoutPlans;

function readDays(raw: string, period: WorkoutPeriod): WorkoutDay[] | null {
  try {
    const v = JSON.parse(raw) as unknown;
    if (!Array.isArray(v)) return null;
    return Array.from({ length: daysIn(period) }, (_, i) => {
      const d = (v[i] ?? {}) as Partial<WorkoutDay>;
      return { muscles: Array.isArray(d.muscles) ? muscleNames.filter((m) => d.muscles!.includes(m)) : [], work: typeof d.work === "string" ? d.work.trim().slice(0, 1500) : "" };
    });
  } catch {
    return null;
  }
}

/** Saves a new plan (planId null) or changes one. Optionally keeps a copy as a template for other members. */
export async function saveWorkout(memberId: number, planId: number | null, _: Result, f: FormData): Promise<Result> {
  const me = await requireUser();
  if (!can.assignWorkouts(me.role)) return { error: "You don't have permission to write workout plans." };
  const level = str(f, "level") as WorkoutLevel;
  const period = str(f, "period") as WorkoutPeriod;
  const startDate = str(f, "startDate");
  if (!(level in levelLabel)) return { error: "Choose the level." };
  if (!(period in periodLabel)) return { error: "Choose weekly or monthly." };
  if (!isDate(startDate)) return { error: "Pick the start date." };
  const days = readDays(str(f, "days"), period);
  if (!days || days.every(isRest)) return { error: "Fill at least one training day." };
  const db = await getDb();
  const member = (await db.select().from(schema.members).where(eq(schema.members.id, memberId)).limit(1))[0];
  if (!member) return { error: "Member not found." };
  const title = opt(f, "title", 80) ?? `${levelLabel[level]} plan`;
  const values = { title, level, period, startDate, days, notes: opt(f, "notes", 1000), byUser: me.id, updatedAt: new Date() };
  if (planId) {
    const [p] = await db.update(W).set(values).where(and(eq(W.id, planId), eq(W.memberId, memberId))).returning({ id: W.id });
    if (!p) return { error: "This plan was deleted." };
  } else await db.insert(W).values({ memberId, ...values });
  if (f.get("asTemplate") === "on") await db.insert(W).values({ memberId: null, ...values });
  await audit(me.id, planId ? "update" : "create", "workout_plan", memberId, { title, level, period });

  const send = f.get("send") === "on" && member.consentWhatsapp;
  if (send) {
    const card = `${await baseUrl()}/card/${member.cardToken}`;
    await queue({
      memberId,
      channel: "whatsapp",
      to: member.phone,
      template: "workout",
      subject: title,
      params: [member.name, "workout plan", card],
      body: `Hi ${member.name}, your workout plan from ${gym.name}:\n\n*${title}* (${levelLabel[level]}, from ${fmtDate(startDate)})\n\n${weekText(days)}\n\n${period === "monthly" ? "This is week 1. " : ""}See each day's workout on your card: ${card}`,
    });
  }
  revalidatePath(`/admin/members/${memberId}`, "layout");
  return { ok: `Workout plan saved${send ? " and added to WhatsApp messages" : ""}.` };
}

export async function deleteWorkout(memberId: number | null, planId: number, _: Result): Promise<Result> {
  const me = await requireUser();
  if (memberId === null ? me.role !== "owner" : !can.assignWorkouts(me.role)) return { error: "You don't have permission to delete this." };
  const db = await getDb();
  const [p] = await db.delete(W).where(and(eq(W.id, planId), memberId === null ? isNull(W.memberId) : eq(W.memberId, memberId))).returning();
  if (!p) return { error: "Already deleted." };
  await audit(me.id, "delete", "workout_plan", planId, { memberId, title: p.title });
  revalidatePath("/admin/members", "layout");
  return { ok: "Deleted." };
}
