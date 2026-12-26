"use server";

import { randomBytes } from "node:crypto";
import { and, desc, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb, schema } from "@/lib/db";
import { can, requireUser } from "@/lib/auth";
import { extraFrom, isDate, isImage, isMode, money, str } from "@/lib/admin/form";
import { memberBalances } from "@/lib/admin/dues";
import { audit, nextNumber } from "@/lib/admin/records";
import { getSettings } from "@/lib/admin/settings";
import { createPayment } from "@/lib/admin/billing";
import { baseUrl, queue, templates } from "@/lib/admin/notify";
import { localPhone } from "@/lib/admin/bot";
import { scanPaperForm, type ScannedFields } from "@/lib/admin/scan";
import { gym } from "@/data/gym";
import { ageOn, endDateFor, fmtDate, isoDate, rupees, waNumber } from "@/lib/admin/util";

export type ActionState = { error?: string; ok?: string } | undefined;

const num = (f: FormData, k: string) => {
  const v = str(f, k);
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const DATA_URL = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

function measurementFrom(f: FormData) {
  const fields = ["weight", "height", "bodyFat", "chest", "waist", "hips", "arms", "thighs", "calves", "bloodSugar", "hemoglobin"] as const;
  const out: Partial<Record<(typeof fields)[number], number>> & { bp?: string; fattyLiver?: string } = {};
  for (const k of fields) {
    const v = num(f, `m_${k}`);
    if (v != null && v > 0 && v < (k === "bloodSugar" ? 1000 : 400)) out[k] = v;
  }
  const bp = str(f, "m_bp").replace(/\s/g, "");
  if (/^\d{2,3}\/\d{2,3}$/.test(bp)) out.bp = bp;
  const liver = str(f, "m_fattyLiver");
  if (["No", "Grade 1", "Grade 2", "Grade 3"].includes(liver)) out.fattyLiver = liver;
  return out;
}

/**
 * Reads and checks the plan + payment fields shared by "new member", "renew", "add PT" and
 * "manual payment" before anything is saved. `p` is the field-name prefix: "" or "pt_".
 */
async function readPlan(f: FormData, p = "") {
  const db = await getDb();
  const choice = str(f, `${p}planId`);
  if (!choice) return null;
  const custom = choice === "custom";
  const plan = custom ? null : (await db.select().from(schema.plans).where(eq(schema.plans.id, Number(choice) || 0)).limit(1))[0];
  if (!custom && !plan) throw new Error("Plan not found.");
  const kind = plan?.kind ?? (p === "pt_" ? ("pt" as const) : ("membership" as const));
  const name = plan?.name ?? str(f, `${p}planName`).slice(0, 60);
  if (name.length < 2) throw new Error("Type a name for the plan.");
  const start = str(f, `${p}startDate`) || isoDate();
  if (!isDate(start)) throw new Error("Pick a valid start date.");
  const end = str(f, `${p}endDate`) || endDateFor(start, plan?.months ?? 1);
  if (!isDate(end) || end < start) throw new Error("The end date must be after the start date.");
  const typed = money(f, `${p}price`);
  if (Number.isNaN(typed)) throw new Error("Enter a valid price.");
  if (custom && typed == null) throw new Error("Enter the price.");
  const price = typed ?? plan!.price;

  let trainer: { id: number; name: string } | undefined;
  if (kind === "pt") {
    const trainerId = Number(str(f, `${p}trainerId`));
    if (!trainerId) throw new Error("Choose the trainer for personal training.");
    trainer = (
      await db
        .select({ id: schema.users.id, name: schema.users.name })
        .from(schema.users)
        .where(and(eq(schema.users.id, trainerId), eq(schema.users.role, "trainer"), eq(schema.users.active, true)))
        .limit(1)
    )[0];
    if (!trainer) throw new Error("That trainer was not found or is disabled.");
  }

  const pay = readPayment(f, p);
  const amount = pay?.amount ?? 0;
  if (amount > price) throw new Error(`The amount received (${rupees(amount)}) is more than the price (${rupees(price)}).`);
  const dueDate = str(f, `${p}dueDate`);
  if (dueDate && !isDate(dueDate)) throw new Error("Pick a valid date for the balance.");
  if (amount < price && !dueDate) throw new Error(`Choose the date when the balance of ${rupees(price - amount)} will be paid.`);

  return {
    name,
    kind,
    planId: plan?.id ?? null,
    start,
    end,
    price,
    discount: plan ? Math.max(0, plan.price - price) : 0,
    note: str(f, `${p}priceNote`).slice(0, 100) || null,
    /** true/false when the form offered "use this price every time", undefined otherwise */
    fixed: plan && kind === "membership" && f.get(`${p}fixedShown`) ? f.get(`${p}fixed`) === "on" : undefined,
    dueDate: amount < price ? dueDate : null,
    trainer,
    pay,
    description: `${name}${trainer ? ` with ${trainer.name}` : " plan"}, ${fmtDate(start)} – ${fmtDate(end)}`,
  };
}
type PlanInput = NonNullable<Awaited<ReturnType<typeof readPlan>>>;

/** Amount, mode, reference and date of a payment; null when nothing was received. */
function readPayment(f: FormData, p = "") {
  const amount = money(f, `${p}amountPaid`);
  if (Number.isNaN(amount)) throw new Error("Enter a valid amount received.");
  if (!amount) return null;
  const mode = str(f, `${p}mode`);
  if (!isMode(mode)) throw new Error("Choose how the member paid.");
  const paidOn = str(f, `${p}paidOn`);
  if (paidOn && (!isDate(paidOn) || paidOn > isoDate())) throw new Error("The payment date can't be in the future.");
  return { amount, mode, reference: str(f, `${p}reference`).slice(0, 100) || null, paidOn: paidOn || null, sendReceipt: f.get(`${p}noReceipt`) !== "on" };
}

/** Saves the plan and the money received for it. */
async function sellPlan(memberId: number, x: PlanInput, userId: number) {
  const db = await getDb();
  const [ms] = await db
    .insert(schema.memberships)
    .values({
      memberId,
      planId: x.planId,
      planName: x.name,
      kind: x.kind,
      startDate: x.start,
      endDate: x.end,
      price: x.price,
      discount: x.discount,
      priceNote: x.note,
      dueDate: x.dueDate,
      trainerId: x.trainer?.id ?? null,
      createdBy: userId,
    })
    .returning();
  await audit(userId, "create", "membership", ms.id, { memberId, plan: x.name, start: x.start, end: x.end, price: x.price, discount: x.discount, dueDate: x.dueDate, trainer: x.trainer?.name });
  if (x.fixed !== undefined)
    await db
      .update(schema.members)
      .set(x.fixed ? { fixedPrice: x.price, fixedPlanId: x.planId, fixedNote: x.note } : { fixedPrice: null, fixedPlanId: null, fixedNote: null })
      .where(eq(schema.members.id, memberId));
  const pay = x.pay ? await takePayment(memberId, ms.id, x.description, x.pay, userId, x.kind === "membership" ? x.end : undefined) : null;
  return { ms, pay };
}

async function takePayment(memberId: number, membershipId: number | null, description: string, p: NonNullable<ReturnType<typeof readPayment>>, userId: number, validTill?: string) {
  const pay = await createPayment({ memberId, membershipId, ...p, description, userId, validTill });
  await audit(userId, "create", "payment", pay.id, { memberId, amount: p.amount, mode: p.mode, docNo: pay.docNo, ...(p.paidOn ? { paidOn: p.paidOn } : {}) });
  return pay;
}

/** "₹500 received, SFC/R/26-27/0001. Balance ₹999 by 5 Jan 2027." */
const saleText = (x: PlanInput, docNo?: string) => {
  const left = x.price - (x.pay?.amount ?? 0);
  return `${docNo ? ` ${rupees(x.pay!.amount)} received, ${docNo}.` : ""}${left > 0 ? ` Balance ${rupees(left)} by ${fmtDate(x.dueDate)}.` : ""}`;
};

/** Contact and ID fields shared by "new member" and "edit member". */
function moreDetails(f: FormData) {
  const idPhoto = str(f, "idPhoto");
  if (idPhoto && !isImage(idPhoto, 900_000)) throw new Error("The ID photo could not be read. Please take it again.");
  return {
    altPhone: str(f, "altPhone").slice(0, 30) || null,
    emergency2Name: str(f, "emergency2Name").slice(0, 80) || null,
    emergency2Phone: str(f, "emergency2Phone").slice(0, 30) || null,
    idType: str(f, "idType").slice(0, 40) || null,
    idPhoto: idPhoto || null,
    extra: extraFrom(f),
  };
}

export async function createMember(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await requireUser();
  if (!can.editMembers(me.role)) return { error: "You don't have permission to add members." };
  const db = await getDb();
  const today = isoDate();

  const name = str(f, "name");
  const phone = str(f, "phone");
  const email = str(f, "email").toLowerCase();
  const dob = str(f, "dob");
  const photo = str(f, "photo");
  const signature = str(f, "signature");

  if (name.length < 2) return { error: "Enter the member's full name." };
  if (!waNumber(phone)) return { error: "Enter a valid 10-digit mobile number." };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email address or leave it empty." };
  if (dob && !isDate(dob)) return { error: "Date of birth is not valid." };
  const age = ageOn(dob || null, today);
  if (age != null && age < 14) return { error: "Minimum age to join is 14 years." };
  if (age != null && age < 18 && !str(f, "guardianName")) return { error: "Members under 18 need a parent or guardian's name and consent." };
  const paperFront = str(f, "paperFront");
  const paperBack = str(f, "paperBack");
  for (const p of [paperFront, paperBack]) if (p && (!DATA_URL.test(p) || p.length > 1_500_000)) return { error: "A form photo could not be read. Please upload it again." };
  // Members moved from the paper register already signed the paper form
  const fromPaper = Boolean(paperFront || paperBack);
  if (!fromPaper && f.get("terms") !== "on") return { error: "The member must accept the terms and conditions." };
  if (!fromPaper && (!signature || !DATA_URL.test(signature))) return { error: "Ask the member to sign in the signature box." };
  if (signature && !DATA_URL.test(signature)) return { error: "The signature could not be read. Please sign again." };
  if (photo && (!DATA_URL.test(photo) || photo.length > 400_000)) return { error: "The photo could not be read. Please take it again." };

  const existing = (await db.select({ id: schema.members.id, code: schema.members.code }).from(schema.members).where(eq(schema.members.phone, phone)).limit(1))[0];
  if (existing && f.get("allowDuplicate") !== "on") return { error: `This mobile number already belongs to member ${existing.code}. Tick "Same number is OK" to continue anyway.` };

  let memberId: number;
  try {
    // Check everything first, so a mistake in the payment part never leaves a half-saved member
    const planInput = await readPlan(f);
    const ptInput = f.get("pt_enabled") === "on" ? await readPlan(f, "pt_") : null;
    const more = moreDetails(f);
    const code = `SFC-${String(await nextNumber("member")).padStart(4, "0")}`;
    const [m] = await db
      .insert(schema.members)
      .values({
        code,
        name,
        gender: str(f, "gender") || null,
        dob: dob || null,
        phone,
        email: email || null,
        address: str(f, "address") || null,
        emergencyName: str(f, "emergencyName") || null,
        emergencyPhone: str(f, "emergencyPhone") || null,
        ...more,
        bloodGroup: str(f, "bloodGroup") || null,
        healthNotes: str(f, "healthNotes") || null,
        batch: str(f, "batch") || null,
        guardianName: str(f, "guardianName") || null,
        photo: photo || null,
        signature: signature || null,
        paperFront: paperFront || null,
        paperBack: paperBack || null,
        termsAcceptedAt: new Date(),
        consentWhatsapp: f.get("consentWhatsapp") === "on",
        consentOffers: f.get("consentOffers") === "on",
        cardToken: randomBytes(18).toString("base64url"),
        notes: str(f, "notes") || null,
        createdBy: me.id,
      })
      .returning();
    memberId = m.id;
    await audit(me.id, "create", "member", m.id, { code });
    // They asked about the gym earlier: close that enquiry as "joined"
    await db
      .update(schema.enquiries)
      .set({ status: "joined", memberId: m.id, wantsCall: false, updatedAt: new Date() })
      .where(and(eq(schema.enquiries.phone, localPhone(waNumber(phone)!)), ne(schema.enquiries.status, "joined")));

    const m1 = measurementFrom(f);
    if (Object.keys(m1).length) await db.insert(schema.measurements).values({ memberId: m.id, takenOn: today, ...m1, byUser: me.id });
    if (planInput) await sellPlan(m.id, planInput, me.id);
    if (ptInput) await sellPlan(m.id, ptInput, me.id);

    // Welcome: email + WhatsApp with Member ID and the membership card link
    const s = await getSettings();
    const t = templates.welcome({
      name: m.name,
      code,
      plan: planInput?.name,
      validTill: planInput ? fmtDate(planInput.end) : undefined,
      cardUrl: `${await baseUrl()}/card/${m.cardToken}`,
    });
    // New sign-ups get the welcome right away; members moved from the paper register only if ticked
    const sendWelcome = fromPaper ? f.get("sendWelcome") === "on" : f.get("sendWelcome") !== "off";
    if (sendWelcome && s.notify.welcomeEmail && m.email) await queue({ memberId: m.id, channel: "email", to: m.email, template: "welcome", ...t });
    if (sendWelcome && s.notify.welcomeWhatsapp && m.consentWhatsapp) await queue({ memberId: m.id, channel: "whatsapp", to: m.phone, template: "welcome", ...t });
  } catch (e) {
    return { error: (e as Error).message || "Something went wrong. Please try again." };
  }
  revalidatePath("/admin", "layout");
  redirect(`/admin/members/${memberId}?created=1`);
}

export async function updateMember(memberId: number, _: ActionState, f: FormData): Promise<ActionState> {
  const me = await requireUser();
  if (!can.editMembers(me.role)) return { error: "You don't have permission to edit members." };
  const db = await getDb();
  const name = str(f, "name");
  const phone = str(f, "phone");
  const email = str(f, "email").toLowerCase();
  const dob = str(f, "dob");
  if (name.length < 2) return { error: "Enter the member's full name." };
  if (!waNumber(phone)) return { error: "Enter a valid 10-digit mobile number." };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email address or leave it empty." };
  if (dob && !isDate(dob)) return { error: "Date of birth is not valid." };
  const photo = str(f, "photo");
  if (photo && !isImage(photo, 400_000)) return { error: "The photo could not be read. Please take it again." };
  let more;
  try {
    more = moreDetails(f);
  } catch (e) {
    return { error: (e as Error).message };
  }
  await db
    .update(schema.members)
    .set({
      name,
      phone,
      email: email || null,
      gender: str(f, "gender") || null,
      dob: dob || null,
      address: str(f, "address") || null,
      emergencyName: str(f, "emergencyName") || null,
      emergencyPhone: str(f, "emergencyPhone") || null,
      ...more,
      bloodGroup: str(f, "bloodGroup") || null,
      healthNotes: str(f, "healthNotes") || null,
      batch: str(f, "batch") || null,
      guardianName: str(f, "guardianName") || null,
      consentWhatsapp: f.get("consentWhatsapp") === "on",
      consentOffers: f.get("consentOffers") === "on",
      notes: str(f, "notes") || null,
      photo: photo || null,
    })
    .where(eq(schema.members.id, memberId));
  await audit(me.id, "update", "member", memberId);
  revalidatePath(`/admin/members/${memberId}`);
  redirect(`/admin/members/${memberId}?saved=1`);
}

export async function renewMembership(memberId: number, _: ActionState, f: FormData): Promise<ActionState> {
  const me = await requireUser();
  if (!can.takePayments(me.role)) return { error: "You don't have permission to sell plans." };
  try {
    const x = await readPlan(f);
    if (!x) return { error: "Choose a plan." };
    const { pay } = await sellPlan(memberId, x, me.id);
    revalidatePath("/admin", "layout");
    return { ok: `${x.name} added until ${fmtDate(x.end)}.${saleText(x, pay?.docNo)}` };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/* ───────────────────────────── Personal training ───────────────────────────── */

export async function addPersonalTraining(memberId: number, _: ActionState, f: FormData): Promise<ActionState> {
  const me = await requireUser();
  if (!can.takePayments(me.role)) return { error: "You don't have permission to add personal training." };
  try {
    const x = await readPlan(f, "pt_");
    if (!x || x.kind !== "pt") return { error: "Choose a personal training plan." };
    const { pay } = await sellPlan(memberId, x, me.id);
    revalidatePath("/admin", "layout");
    return { ok: `Personal training with ${x.trainer?.name} added until ${fmtDate(x.end)}.${saleText(x, pay?.docNo)}` };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function changePtTrainer(membershipId: number, _: ActionState, f: FormData): Promise<ActionState> {
  const me = await requireUser();
  if (!can.takePayments(me.role)) return { error: "You don't have permission to change trainers." };
  const db = await getDb();
  const trainerId = Number(str(f, "trainerId"));
  const trainer = (
    await db
      .select({ id: schema.users.id, name: schema.users.name })
      .from(schema.users)
      .where(and(eq(schema.users.id, trainerId), eq(schema.users.role, "trainer"), eq(schema.users.active, true)))
      .limit(1)
  )[0];
  if (!trainer) return { error: "Choose an active trainer." };
  const [ms] = await db
    .update(schema.memberships)
    .set({ trainerId: trainer.id })
    .where(and(eq(schema.memberships.id, membershipId), eq(schema.memberships.kind, "pt")))
    .returning();
  if (!ms) return { error: "Personal training not found." };
  await audit(me.id, "change_trainer", "membership", membershipId, { trainer: trainer.name });
  revalidatePath(`/admin/members/${ms.memberId}`);
  return { ok: `Trainer changed to ${trainer.name}.` };
}

/** Ends PT today. History and payments stay; fees are non-refundable as per the terms. */
export async function stopPersonalTraining(membershipId: number, _: ActionState, f: FormData): Promise<ActionState> {
  const me = await requireUser();
  if (!can.takePayments(me.role)) return { error: "You don't have permission to stop personal training." };
  const reason = str(f, "reason");
  if (reason.length < 3) return { error: "Give a short reason." };
  const db = await getDb();
  const today = isoDate();
  const cur = (await db.select().from(schema.memberships).where(and(eq(schema.memberships.id, membershipId), eq(schema.memberships.kind, "pt"))).limit(1))[0];
  if (!cur) return { error: "Personal training not found." };
  if (cur.stoppedAt) return { error: "This personal training is already stopped." };
  const stopOn = cur.startDate > today ? cur.startDate : today;
  await db
    .update(schema.memberships)
    .set({ endDate: stopOn < cur.endDate ? stopOn : cur.endDate, stoppedAt: new Date(), stopReason: reason })
    .where(eq(schema.memberships.id, membershipId));
  await audit(me.id, "stop_pt", "membership", membershipId, { reason, previousEnd: cur.endDate });
  revalidatePath(`/admin/members/${cur.memberId}`);
  return { ok: "Personal training stopped." };
}

/** Correct a plan: anyone who takes payments can move the balance date; price and dates are for the owner. */
export async function editPlan(membershipId: number, _: ActionState, f: FormData): Promise<ActionState> {
  const me = await requireUser();
  if (!can.takePayments(me.role)) return { error: "You don't have permission to change plans." };
  const db = await getDb();
  const cur = (await db.select().from(schema.memberships).where(eq(schema.memberships.id, membershipId)).limit(1))[0];
  if (!cur) return { error: "Plan not found." };
  const dueDate = str(f, "dueDate");
  if (dueDate && !isDate(dueDate)) return { error: "Pick a valid date for the balance." };
  const next: Partial<typeof schema.memberships.$inferInsert> = { dueDate: dueDate || null };
  if (me.role === "owner") {
    const start = str(f, "startDate");
    const end = str(f, "endDate");
    const price = money(f, "price");
    if (!isDate(start) || !isDate(end) || end < start) return { error: "The end date must be after the start date." };
    if (price == null || Number.isNaN(price)) return { error: "Enter a valid price." };
    const paid = (await memberBalances(cur.memberId)).find((b) => b.membershipId === membershipId)?.paid ?? 0;
    if (price < paid) return { error: `${rupees(paid)} is already paid for this plan, so the price can't be lower.` };
    // Lowering the price is a discount; keep the original price visible
    Object.assign(next, { startDate: start, endDate: end, price, discount: Math.max(0, cur.price + cur.discount - price), priceNote: str(f, "priceNote").slice(0, 100) || null });
  }
  await db.update(schema.memberships).set(next).where(eq(schema.memberships.id, membershipId));
  await audit(me.id, "update", "membership", membershipId, { before: { price: cur.price, start: cur.startDate, end: cur.endDate, dueDate: cur.dueDate }, after: next });
  revalidatePath("/admin", "layout");
  return { ok: "Plan updated." };
}

/** Owner only: remove a gym plan or PT added by mistake (only when no payment is attached). */
export async function deletePlan(membershipId: number, _: ActionState): Promise<ActionState> {
  const me = await requireUser();
  if (me.role !== "owner") return { error: "Only the owner can delete." };
  const db = await getDb();
  const cur = (await db.select().from(schema.memberships).where(eq(schema.memberships.id, membershipId)).limit(1))[0];
  if (!cur) return { error: "Plan not found." };
  const paid = await db
    .select({ id: schema.payments.id })
    .from(schema.payments)
    .where(and(eq(schema.payments.membershipId, membershipId), eq(schema.payments.voided, false)))
    .limit(1);
  if (paid.length) return { error: "A payment is linked to this plan. Cancel that payment first." };
  await db.delete(schema.memberships).where(eq(schema.memberships.id, membershipId));
  await audit(me.id, "delete", "membership", membershipId, { memberId: cur.memberId, plan: cur.planName });
  revalidatePath("/admin", "layout");
  return { ok: "Deleted." };
}

export async function recordPayment(memberId: number, _: ActionState, f: FormData): Promise<ActionState> {
  const me = await requireUser();
  if (!can.takePayments(me.role)) return { error: "You don't have permission to take payments." };
  const membershipId = Number(str(f, "membershipId")) || null;
  try {
    const input = readPayment(f);
    if (!input) return { error: "Enter the amount received." };
    const plan = membershipId ? (await memberBalances(memberId)).find((b) => b.membershipId === membershipId) : undefined;
    if (membershipId && !plan) return { error: "Choose what the payment is for." };
    if (plan && input.amount > plan.due) return { error: `Only ${rupees(plan.due)} is pending for ${plan.planName}.` };
    const left = plan ? plan.due - input.amount : 0;
    const nextDate = str(f, "nextDueDate");
    if (nextDate && !isDate(nextDate)) return { error: "Pick a valid date for the rest." };
    if (left > 0 && !nextDate) return { error: `${rupees(left)} is still left. Choose the date when it will be paid.` };
    if (plan) await (await getDb()).update(schema.memberships).set({ dueDate: left > 0 ? nextDate : null }).where(eq(schema.memberships.id, plan.membershipId));
    const description = str(f, "description").slice(0, 200) || (plan ? `${left > 0 ? "Part payment" : "Balance payment"} for ${plan.planName}, ${fmtDate(plan.startDate)} – ${fmtDate(plan.endDate)}` : "Other payment");
    const pay = await takePayment(memberId, membershipId, description, input, me.id);
    revalidatePath("/admin", "layout");
    return { ok: `${rupees(pay.amount)} recorded, ${pay.docNo}.${left > 0 ? ` Balance ${rupees(left)} by ${fmtDate(nextDate)}.` : plan ? " Fully paid." : ""}` };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function addMeasurement(memberId: number, _: ActionState, f: FormData): Promise<ActionState> {
  const me = await requireUser();
  const db = await getDb();
  const takenOn = str(f, "takenOn") || isoDate();
  if (!isDate(takenOn)) return { error: "Pick a valid date." };
  const m = measurementFrom(f);
  if (!Object.keys(m).length) return { error: "Enter at least one measurement." };
  await db.insert(schema.measurements).values({ memberId, takenOn, ...m, notes: str(f, "m_notes") || null, byUser: me.id });
  await audit(me.id, "create", "measurement", memberId, m);

  // Report to the member on WhatsApp, with the change since last time
  const s = await getSettings();
  const member = (await db.select().from(schema.members).where(eq(schema.members.id, memberId)).limit(1))[0];
  if (member && s.notify.measurementWhatsapp && member.consentWhatsapp && f.get("send") === "on") {
    const prev = (
      await db
        .select()
        .from(schema.measurements)
        .where(eq(schema.measurements.memberId, memberId))
        .orderBy(desc(schema.measurements.takenOn), desc(schema.measurements.id))
        .limit(2)
    )[1];
    const label: Record<string, [string, string]> = {
      weight: ["Weight", "kg"], bodyFat: ["Body fat", "%"], waist: ["Waist", "cm"], chest: ["Chest", "cm"], hips: ["Hips", "cm"], arms: ["Arms", "cm"], thighs: ["Thighs", "cm"], calves: ["Calves", "cm"], height: ["Height", "cm"],
      bloodSugar: ["Blood sugar", "mg/dL"], hemoglobin: ["Haemoglobin", "g/dL"], bp: ["Blood pressure", ""], fattyLiver: ["Fatty liver", ""],
    };
    const lines = Object.entries(m).map(([k, v]) => {
      const before = prev?.[k as keyof typeof prev] as number | null | undefined;
      if (typeof v === "string") return `${label[k][0]}: ${v}`;
      const diff = before != null ? Math.round((v - before) * 10) / 10 : null;
      return `${label[k][0]}: ${v} ${label[k][1]}${diff ? ` (${diff > 0 ? "+" : ""}${diff})` : ""}`;
    });
    if (m.weight && m.height) lines.push(`BMI: ${(m.weight / (m.height / 100) ** 2).toFixed(1)}`);
    await queue({ memberId, channel: "whatsapp", to: member.phone, template: "measurement", ...templates.measurement({ name: member.name, date: fmtDate(takenOn), lines }) });
  }
  revalidatePath(`/admin/members/${memberId}`);
  return { ok: "Measurements saved." };
}

export async function voidPayment(paymentId: number, _: ActionState, f: FormData): Promise<ActionState> {
  const me = await requireUser();
  if (!can.voidPayments(me.role)) return { error: "Only the owner can cancel a payment." };
  const reason = str(f, "reason");
  if (reason.length < 3) return { error: "Give a short reason." };
  const db = await getDb();
  const [p] = await db.update(schema.payments).set({ voided: true, voidReason: reason }).where(and(eq(schema.payments.id, paymentId), eq(schema.payments.voided, false))).returning();
  if (!p) return { error: "Payment not found or already cancelled." };
  await audit(me.id, "void", "payment", paymentId, { reason, docNo: p.docNo, amount: p.amount });
  revalidatePath(`/admin/members/${p.memberId}`);
  revalidatePath("/admin/payments");
  return { ok: `${p.docNo} cancelled.` };
}


/* ───────────────────────────── Diet plan ───────────────────────────── */

export async function saveDietPlan(memberId: number, _: ActionState, f: FormData): Promise<ActionState> {
  const me = await requireUser();
  const title = str(f, "title") || "Diet plan";
  const body = str(f, "body");
  if (body.length < 10) return { error: "Write the diet plan." };
  if (body.length > 3000) return { error: "Keep the plan under 3,000 characters." };
  const db = await getDb();
  const member = (await db.select().from(schema.members).where(eq(schema.members.id, memberId)).limit(1))[0];
  if (!member) return { error: "Member not found." };
  await db.insert(schema.dietPlans).values({ memberId, title: title.slice(0, 80), body, byUser: me.id });
  await audit(me.id, "create", "diet_plan", memberId, { title });
  const send = f.get("send") === "on" && member.consentWhatsapp;
  if (send) await queue({ memberId, channel: "whatsapp", to: member.phone, template: "diet", subject: title, params: [member.name, "diet plan", `${await baseUrl()}/card/${member.cardToken}`], body: `Hi ${member.name}, your diet plan from ${gym.name}:\n\n*${title}*\n${body}` });
  revalidatePath(`/admin/members/${memberId}`);
  return { ok: send ? "Diet plan saved and added to WhatsApp messages." : "Diet plan saved." };
}

/* ───────────────────────────── Paper register → digital ───────────────────────────── */

export type ScanState = { error?: string; fields?: ScannedFields } | undefined;

/** Reads the front/back photos of an old paper form and returns the fields found. */
export async function readPaperForm(_: ScanState, f: FormData): Promise<ScanState> {
  const me = await requireUser();
  if (!can.editMembers(me.role)) return { error: "You don't have permission to add members." };
  const images = ["front", "back"].map((k) => str(f, k)).filter((v) => DATA_URL.test(v) && v.length < 1_500_000);
  if (!images.length) return { error: "Upload a photo of the form first." };
  try {
    return { fields: await scanPaperForm(images) };
  } catch (e) {
    return { error: (e as Error).message };
  }
}
