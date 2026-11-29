"use server";

import { and, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema } from "@/lib/db";
import { hashPassword, requireRole, requireUser, tempPassword } from "@/lib/auth";
import type { Role } from "@/lib/db/schema";
import { audit } from "@/lib/admin/records";
import { getSettings, saveSettings, type BusinessSettings } from "@/lib/admin/settings";
import { deliver } from "@/lib/admin/notify";

export type ActionState = { error?: string; ok?: string; secret?: string } | undefined;

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const ROLES: Role[] = ["owner", "staff", "trainer"];

/* ───────────────────────────── Staff & trainers (owner only) ───────────────────────────── */

export async function createStaff(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await requireRole("owner");
  const db = await getDb();
  const name = str(f, "name");
  const email = str(f, "email").toLowerCase();
  const phone = str(f, "phone");
  const role = str(f, "role") as Role;
  if (name.length < 2) return { error: "Enter a name." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email. It is used to sign in." };
  if (!ROLES.includes(role)) return { error: "Choose a role." };
  const exists = (await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email)).limit(1))[0];
  if (exists) return { error: "Someone already uses this email." };
  const pw = tempPassword();
  const [u] = await db
    .insert(schema.users)
    .values({ name, email, phone: phone || null, role, passwordHash: await hashPassword(pw), mustChangePassword: true })
    .returning({ id: schema.users.id });
  await audit(me.id, "create", "user", u.id, { name, email, role });
  revalidatePath("/admin/staff");
  return { ok: `${name} can now sign in with ${email}.`, secret: pw };
}

export async function updateStaff(userId: number, _: ActionState, f: FormData): Promise<ActionState> {
  const me = await requireRole("owner");
  const db = await getDb();
  const role = str(f, "role") as Role;
  const active = f.get("active") === "on";
  const name = str(f, "name");
  const phone = str(f, "phone");
  if (!ROLES.includes(role)) return { error: "Choose a role." };
  if (userId === me.id && (!active || role !== "owner")) return { error: "You can't disable yourself or remove your own owner role." };
  await db.update(schema.users).set({ role, active, ...(name ? { name } : {}), phone: phone || null }).where(eq(schema.users.id, userId));
  if (!active) await db.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
  await audit(me.id, "update", "user", userId, { role, active });
  revalidatePath("/admin/staff");
  return { ok: "Saved." };
}

export async function resetStaffPassword(userId: number, _: ActionState): Promise<ActionState> {
  const me = await requireRole("owner");
  const db = await getDb();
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
    },
  };
  await saveSettings(next);
  await audit(me.id, "update", "settings", "business", { gstMode, reminderDays: next.reminderDays });
  revalidatePath("/admin/settings");
  return { ok: "Settings saved." };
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
