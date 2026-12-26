"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema } from "@/lib/db";
import { hashPassword, requireRole, tempPassword } from "@/lib/auth";
import type { Role, SalaryKind } from "@/lib/db/schema";
import { extraFrom, isDate, isImage, isMode, isMonth, money, opt, str } from "@/lib/admin/form";
import { audit } from "@/lib/admin/records";
import { salaryKinds } from "@/lib/admin/salary";
import { fmtMonth, isoDate, rupees } from "@/lib/admin/util";

type Result = { error?: string; ok?: string; secret?: string } | undefined;
const ROLES: Role[] = ["owner", "staff", "trainer", "helper"];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Work details from the form. Throws a message the owner can act on. */
function detailsFrom(f: FormData) {
  const joinedOn = str(f, "joinedOn");
  const leftOn = str(f, "leftOn");
  if (joinedOn && !isDate(joinedOn)) throw new Error("Pick a valid joining date.");
  if (leftOn && (!isDate(leftOn) || (joinedOn && leftOn < joinedOn))) throw new Error("The leaving date must be after the joining date.");
  const photo = str(f, "photo");
  const idPhoto = str(f, "idPhoto");
  if ((photo && !isImage(photo, 400_000)) || (idPhoto && !isImage(idPhoto, 900_000))) throw new Error("A photo could not be read. Please take it again.");
  return {
    jobTitle: opt(f, "jobTitle", 80),
    responsibilities: opt(f, "responsibilities", 2000),
    benefits: opt(f, "benefits", 1000),
    shift: opt(f, "shift", 100),
    altPhone: opt(f, "altPhone", 30),
    address: opt(f, "address", 500),
    emergencyName: opt(f, "emergencyName", 80),
    emergencyPhone: opt(f, "emergencyPhone", 30),
    photo: photo || null,
    idPhoto: idPhoto || null,
    joinedOn: joinedOn || null,
    leftOn: leftOn || null,
    payTo: opt(f, "payTo", 300),
    notes: opt(f, "notes", 1000),
    extra: extraFrom(f),
  };
}

function salaryDayFrom(f: FormData) {
  const v = str(f, "salaryDay");
  if (!v) return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1 || n > 31) throw new Error("The salary date must be a day from 1 to 31.");
  return n;
}

async function account(f: FormData, userId?: number) {
  const name = str(f, "name");
  const role = str(f, "role") as Role;
  const email = role === "helper" ? "" : str(f, "email").toLowerCase();
  if (name.length < 2) throw new Error("Enter a name.");
  if (!ROLES.includes(role)) throw new Error("Choose a role.");
  if (role !== "helper" && !EMAIL.test(email)) throw new Error("Enter a valid email. It is used to sign in.");
  if (email) {
    const db = await getDb();
    const other = (await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email)).limit(1))[0];
    if (other && other.id !== userId) throw new Error("Someone already uses this email.");
  }
  return { name, role, email: email || null, phone: opt(f, "phone", 30) };
}

export async function createStaff(_: Result, f: FormData): Promise<Result> {
  const me = await requireRole("owner");
  const db = await getDb();
  try {
    const who = await account(f);
    const details = detailsFrom(f);
    const salaryDay = salaryDayFrom(f);
    const salary = money(f, "salary");
    if (Number.isNaN(salary)) return { error: "Enter a valid salary." };
    const pw = who.role === "helper" ? null : tempPassword();
    const [u] = await db
      .insert(schema.users)
      .values({ ...who, passwordHash: pw ? await hashPassword(pw) : "", mustChangePassword: true })
      .returning({ id: schema.users.id });
    await db.insert(schema.employees).values({ userId: u.id, ...details, salaryDay, salaryRates: salary ? [{ from: isoDate().slice(0, 7), amount: salary }] : [] });
    await audit(me.id, "create", "user", u.id, { name: who.name, email: who.email, role: who.role });
    revalidatePath("/admin", "layout");
    return pw ? { ok: `${who.name} can now sign in with ${who.email}.`, secret: pw } : { ok: `${who.name} added.` };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function updateStaff(userId: number, _: Result, f: FormData): Promise<Result> {
  const me = await requireRole("owner");
  const db = await getDb();
  const active = f.get("active") === "on";
  try {
    const cur = (await db.select({ role: schema.users.role, passwordHash: schema.users.passwordHash }).from(schema.users).where(eq(schema.users.id, userId)).limit(1))[0];
    if (!cur) return { error: "Person not found." };
    const who = await account(f, userId);
    if (userId === me.id && (!active || who.role !== "owner")) return { error: "You can't disable yourself or remove your own owner role." };
    const details = detailsFrom(f);
    // A helper who becomes staff gets a login: show the first password once
    const pw = who.role !== "helper" && !cur.passwordHash ? tempPassword() : null;
    await db
      .update(schema.users)
      .set({ ...who, active, ...(pw ? { passwordHash: await hashPassword(pw), mustChangePassword: true } : {}) })
      .where(eq(schema.users.id, userId));
    await db.insert(schema.employees).values({ userId, ...details }).onConflictDoUpdate({ target: schema.employees.userId, set: details });
    if (!active || who.role === "helper") await db.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
    await audit(me.id, "update", "user", userId, { role: who.role, active });
    revalidatePath("/admin", "layout");
    return { ok: "Saved.", ...(pw ? { secret: pw } : {}) };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/* ───────────── Salary ───────────── */

export async function saveSalary(userId: number, _: Result, f: FormData): Promise<Result> {
  const me = await requireRole("owner");
  const amount = money(f, "salary");
  const from = str(f, "from");
  if (amount == null || Number.isNaN(amount)) return { error: "Enter the monthly salary." };
  if (!isMonth(from)) return { error: "Choose the month this salary starts from." };
  const db = await getDb();
  try {
    const salaryDay = salaryDayFrom(f);
    const cur = (await db.select({ rates: schema.employees.salaryRates }).from(schema.employees).where(eq(schema.employees.userId, userId)).limit(1))[0];
    const salaryRates = [...(cur?.rates ?? []).filter((r) => r.from !== from), { from, amount }].sort((a, b) => a.from.localeCompare(b.from));
    await db.insert(schema.employees).values({ userId, salaryRates, salaryDay }).onConflictDoUpdate({ target: schema.employees.userId, set: { salaryRates, salaryDay } });
    await audit(me.id, "set_salary", "user", userId, { amount, from, salaryDay });
    revalidatePath("/admin", "layout");
    return { ok: `Salary is ${rupees(amount)} a month from ${fmtMonth(from)}.` };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function paySalary(userId: number, _: Result, f: FormData): Promise<Result> {
  const me = await requireRole("owner");
  const amount = money(f, "amount");
  const month = str(f, "month");
  const kind = str(f, "kind") as SalaryKind;
  const paidOn = str(f, "paidOn");
  const mode = str(f, "mode");
  if (!amount || Number.isNaN(amount)) return { error: "Enter the amount paid." };
  if (!isMonth(month)) return { error: "Choose the month this is for." };
  if (!(kind in salaryKinds)) return { error: "Choose what the payment is." };
  if (!isDate(paidOn) || paidOn > isoDate()) return { error: "The payment date can't be in the future." };
  if (!isMode(mode)) return { error: "Choose how it was paid." };
  const db = await getDb();
  const settles = kind === "salary" && f.get("settles") === "on";
  const [p] = await db
    .insert(schema.salaryPayments)
    .values({ userId, month, kind, amount, settles, paidOn, mode, note: opt(f, "note", 200), byUser: me.id })
    .returning({ id: schema.salaryPayments.id });
  await audit(me.id, "create", "salary_payment", p.id, { userId, month, kind, amount });
  revalidatePath("/admin", "layout");
  return { ok: `${rupees(amount)} saved for ${fmtMonth(month)}.` };
}

export async function deleteSalaryPayment(userId: number, id: number, _: Result): Promise<Result> {
  const me = await requireRole("owner");
  const db = await getDb();
  const [p] = await db.delete(schema.salaryPayments).where(and(eq(schema.salaryPayments.id, id), eq(schema.salaryPayments.userId, userId))).returning();
  if (!p) return { error: "Already deleted." };
  await audit(me.id, "delete", "salary_payment", id, p);
  revalidatePath("/admin", "layout");
  return { ok: "Deleted." };
}
