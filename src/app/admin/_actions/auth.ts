"use server";

import { and, count, eq, gt } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb, schema } from "@/lib/db";
import { clientInfo, createSession, destroySession, hashPassword, requireUser, verifyPassword } from "@/lib/auth";
import { audit } from "@/lib/admin/records";

export type FormState = { error?: string; ok?: string } | undefined;

const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const pwProblem = (p: string) => (p.length < 8 ? "Use at least 8 characters." : !/[A-Za-z]/.test(p) || !/\d/.test(p) ? "Use letters and numbers." : null);

/** First run only: create the owner account when no users exist yet. */
export async function setupOwner(_: FormState, form: FormData): Promise<FormState> {
  const db = await getDb();
  const [{ n }] = await db.select({ n: count() }).from(schema.users);
  if (n > 0) redirect("/admin/login");

  const name = String(form.get("name") ?? "").trim();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const phone = String(form.get("phone") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (name.length < 2) return { error: "Enter your name." };
  if (!emailOk(email)) return { error: "Enter a valid email." };
  const pw = pwProblem(password);
  if (pw) return { error: pw };

  const [u] = await db
    .insert(schema.users)
    .values({ name, email, phone: phone || null, role: "owner", passwordHash: await hashPassword(password), lastLoginAt: new Date() })
    .returning({ id: schema.users.id });
  const { ip, userAgent } = await clientInfo();
  await db.insert(schema.loginLogs).values({ userId: u.id, email, success: true, ip, userAgent });
  await audit(u.id, "create", "user", u.id, { role: "owner", via: "setup" });
  await createSession(u.id);
  redirect("/admin");
}

export async function login(_: FormState, form: FormData): Promise<FormState> {
  const db = await getDb();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const { ip, userAgent } = await clientInfo();
  if (!email || !password) return { error: "Enter your email and password." };

  // Slow down guessing: 5 failed tries per email in 15 minutes
  const since = new Date(Date.now() - 15 * 60_000);
  const [{ fails }] = await db
    .select({ fails: count() })
    .from(schema.loginLogs)
    .where(and(eq(schema.loginLogs.email, email), eq(schema.loginLogs.success, false), gt(schema.loginLogs.at, since)));
  if (fails >= 5) return { error: "Too many wrong attempts. Try again in 15 minutes or ask the owner to reset your password." };

  const user = (await db.select().from(schema.users).where(eq(schema.users.email, email)).limit(1))[0];
  const ok = user && user.active && user.role !== "helper" && (await verifyPassword(password, user.passwordHash));
  await db.insert(schema.loginLogs).values({ userId: user?.id ?? null, email, success: Boolean(ok), ip, userAgent });
  if (!ok) return { error: user && !user.active ? "This account is disabled. Contact the owner." : "Wrong email or password." };

  await db.update(schema.users).set({ lastLoginAt: new Date() }).where(eq(schema.users.id, user.id));
  await createSession(user.id);
  redirect(user.mustChangePassword ? "/admin/account?first=1" : "/admin");
}

export async function logout() {
  await destroySession();
  redirect("/admin/login");
}

export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser();
  const db = await getDb();
  const current = String(form.get("current") ?? "");
  const next = String(form.get("next") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  const user = (await db.select().from(schema.users).where(eq(schema.users.id, me.id)).limit(1))[0];
  if (!user || !(await verifyPassword(current, user.passwordHash))) return { error: "Current password is wrong." };
  const pw = pwProblem(next);
  if (pw) return { error: pw };
  if (next !== confirm) return { error: "The new passwords don't match." };
  await db.update(schema.users).set({ passwordHash: await hashPassword(next), mustChangePassword: false }).where(eq(schema.users.id, me.id));
  // Sign out other devices
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, me.id));
  await createSession(me.id);
  await audit(me.id, "change_password", "user", me.id);
  return { ok: "Password changed." };
}
