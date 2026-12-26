"use server";

import { and, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema } from "@/lib/db";
import { hashPassword, requireRole, requireUser, tempPassword } from "@/lib/auth";
import { audit } from "@/lib/admin/records";
import { getEmail, getSettings, saveEmail, saveSettings, type BusinessSettings } from "@/lib/admin/settings";
import { deliver, sendEmail } from "@/lib/admin/notify";

export type ActionState = { error?: string; ok?: string; secret?: string } | undefined;

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

/* ───────────── Passwords (other staff actions are in ./staff.ts) ───────────── */

export async function resetStaffPassword(userId: number, _: ActionState): Promise<ActionState> {
  const me = await requireRole("owner");
  const db = await getDb();
  const person = (await db.select({ email: schema.users.email, role: schema.users.role }).from(schema.users).where(eq(schema.users.id, userId)).limit(1))[0];
  if (!person?.email || person.role === "helper") return { error: "This person has no admin login." };
  const pw = tempPassword();
  await db.update(schema.users).set({ passwordHash: await hashPassword(pw), mustChangePassword: true }).where(eq(schema.users.id, userId));
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
  await audit(me.id, "reset_password", "user", userId);
  return { ok: "New temporary password created. They must change it after signing in.", secret: pw };
}

/* ───────────────────────────── Plans & prices (owner only) ───────────────────────────── */

export async function savePlan(planId: number | null, _: ActionState, f: FormData): Promise<ActionState> {
  const me = await requireRole("owner");
  const db = await getDb();
  const name = str(f, "name");
  const months = Number(str(f, "months"));
  const price = Math.round(Number(str(f, "price")) * 100);
  const kind = str(f, "kind") === "pt" ? "pt" : "membership";
  const active = f.get("active") === "on";
  const sort = Number(str(f, "sort")) || 0;
  if (name.length < 2) return { error: "Enter a plan name." };
  if (!Number.isInteger(months) || months < 1 || months > 36) return { error: "Months must be between 1 and 36." };
  if (!Number.isFinite(price) || price < 0) return { error: "Enter a valid price." };
  if (planId) {
    await db.update(schema.plans).set({ name, months, price, kind, active, sort }).where(eq(schema.plans.id, planId));
    await audit(me.id, "update", "plan", planId, { name, months, price, kind, active });
  } else {
    const [p] = await db.insert(schema.plans).values({ name, months, price, kind, active, sort }).returning({ id: schema.plans.id });
    await audit(me.id, "create", "plan", p.id, { name, months, price, kind });
  }
  revalidatePath("/admin/plans");
  return { ok: "Plan saved." };
}

/* ───────────────────────────── Settings (owner only) ───────────────────────────── */

export async function saveBusinessSettings(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await requireRole("owner");
  const cur = await getSettings();
  const gstMode = str(f, "gstMode") as BusinessSettings["gstMode"];
  const gstin = str(f, "gstin").toUpperCase();
  if (!["none", "regular", "composition"].includes(gstMode)) return { error: "Choose a GST option." };
  if (gstMode !== "none" && !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(gstin)) return { error: "Enter a valid 15-character GSTIN." };
  const reminderDays = str(f, "reminderDays")
    .split(/[,\s]+/)
    .filter(Boolean)
    .map(Number)
    .filter((n) => Number.isInteger(n) && n >= -30 && n <= 60);
  const qr = str(f, "paymentQr");
  const next: BusinessSettings = {
    ...cur,
    legalName: str(f, "legalName") || cur.legalName,
    address: str(f, "address") || cur.address,
    phone: str(f, "phone"),
    email: str(f, "email"),
    gstMode,
    gstin,
    sacCode: str(f, "sacCode") || "999723",
    pricesIncludeGst: f.get("pricesIncludeGst") === "on",
    invoicePrefix: (str(f, "invoicePrefix") || "SFC").replace(/[^A-Za-z0-9]/g, "").slice(0, 6) || "SFC",
    upiId: str(f, "upiId"),
    upiName: str(f, "upiName"),
    bankName: str(f, "bankName"),
    bankAccount: str(f, "bankAccount"),
    bankIfsc: str(f, "bankIfsc").toUpperCase(),
    bankBranch: str(f, "bankBranch"),
    paymentQr: f.get("removeQr") === "on" ? "" : qr && /^data:image\/(png|jpeg|webp);base64,/.test(qr) && qr.length < 600_000 ? qr : cur.paymentQr,
    reminderDays: reminderDays.length ? [...new Set(reminderDays)].sort((a, b) => b - a) : cur.reminderDays,
    notify: {
      welcomeEmail: f.get("n_welcomeEmail") === "on",
      welcomeWhatsapp: f.get("n_welcomeWhatsapp") === "on",
      receiptEmail: f.get("n_receiptEmail") === "on",
      receiptWhatsapp: f.get("n_receiptWhatsapp") === "on",
      measurementWhatsapp: f.get("n_measurementWhatsapp") === "on",
      reminders: f.get("n_reminders") === "on",
      dues: f.get("n_dues") === "on",
    },
  };
  await saveSettings(next);
  await audit(me.id, "update", "settings", "business", { gstMode, reminderDays: next.reminderDays });
  revalidatePath("/admin/settings");
  return { ok: "Settings saved." };
}

/* ───────────── Auto messages and email connection (owner only) ───────────── */

export async function setAutoSend(on: boolean) {
  const me = await requireRole("owner");
  await saveSettings({ ...(await getSettings()), autoSend: on === true });
  await audit(me.id, "update", "settings", "auto_messages", { on: on === true });
  revalidatePath("/admin", "layout");
}

export async function saveEmailConnection(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await requireRole("owner");
  const address = str(f, "address").toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return { error: "Enter the gym's Gmail address." };
  const cur = await getEmail();
  const typed = str(f, "appPassword").replace(/\s/g, "");
  if (typed && !/^[a-z]{16}$/i.test(typed)) return { error: "An app password has 16 letters. It is not the normal Gmail password." };
  if (!typed && address !== cur.address) return { error: "Paste the app password of this Gmail account too." };
  const appPassword = typed || cur.appPassword;
  if (!appPassword) return { error: "Paste the Gmail app password." };
  await saveEmail({ address, appPassword });
  await audit(me.id, "update", "settings", "email", { address });
  revalidatePath("/admin/settings");
  return { ok: "Email connection saved. Send a test email to check it." };
}

export async function testEmail(): Promise<ActionState> {
  const me = await requireRole("owner");
  const cfg = await getEmail();
  if (!cfg.appPassword) return { error: "Save the Gmail app password first." };
  try {
    await sendEmail(cfg, me.email, "Test email from your gym admin", "This is a test. Email sending works.");
    return { ok: `Test email sent to ${me.email}.` };
  } catch (e) {
    return { error: String((e as Error).message).slice(0, 300) };
  }
}

/* ───────────────────────────── Messages ───────────────────────────── */

export async function markMessageSent(messageId: number) {
  const me = await requireUser();
  if (me.role === "trainer") return;
  const db = await getDb();
  await db.update(schema.messages).set({ status: "sent", sentAt: new Date(), error: null }).where(and(eq(schema.messages.id, messageId), ne(schema.messages.status, "sent")));
  revalidatePath("/admin/messages");
}

export async function retryMessage(messageId: number) {
  const me = await requireUser();
  if (me.role === "trainer") return;
  await deliver(messageId);
  revalidatePath("/admin/messages");
}

export async function skipMessage(messageId: number) {
  const me = await requireUser();
  if (me.role === "trainer") return;
  const db = await getDb();
  await db.update(schema.messages).set({ status: "skipped" }).where(eq(schema.messages.id, messageId));
  revalidatePath("/admin/messages");
}
