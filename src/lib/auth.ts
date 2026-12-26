import "server-only";
import { createHash, randomBytes, scrypt as _scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { and, eq, gt } from "drizzle-orm";
import { getDb, schema } from "./db";
import type { Role } from "./db/schema";

/**
 * Staff authentication: email + password, server-side sessions.
 * - Passwords: scrypt with a random salt (Node built-in, no extra package).
 * - Session cookie holds a random token; the database stores only its SHA-256,
 *   so a leaked database can't be used to log in.
 * - Every server action calls requireUser()/requireRole() again; never trust the page.
 */
const scrypt = promisify(_scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
export const SESSION_COOKIE = "sfc_session";
const SESSION_DAYS = 14;

export type SessionUser = { id: number; name: string; email: string; role: Role; mustChangePassword: boolean };

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [algo, saltHex, keyHex] = stored.split("$");
  if (algo !== "scrypt" || !saltHex || !keyHex) return false;
  const key = await scrypt(password, Buffer.from(saltHex, "hex"), 64);
  const expected = Buffer.from(keyHex, "hex");
  return expected.length === key.length && timingSafeEqual(expected, key);
}

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

/** Readable temporary password for new staff, e.g. "Gym-4821-kmtp". */
export function tempPassword() {
  const letters = "abcdefghjkmnpqrstuvwxyz";
  const word = Array.from(randomBytes(4), (b) => letters[b % letters.length]).join("");
  return `Gym-${1000 + (randomBytes(2).readUInt16BE() % 9000)}-${word}`;
}

export async function createSession(userId: number) {
  const db = await getDb();
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400_000);
  const ua = (await headers()).get("user-agent")?.slice(0, 300) ?? null;
  await db.insert(schema.sessions).values({ id: sha256(token), userId, expiresAt, userAgent: ua });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.delete(schema.sessions).where(eq(schema.sessions.id, sha256(token)));
  }
  jar.delete(SESSION_COOKIE);
}

/** The logged-in staff user, or null. Reads the cookie, so call it inside <Suspense>. */
export async function getUser(): Promise<SessionUser | null> {
  await connection(); // per-request: reads the clock and the database
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const rows = await db
    .select({
      id: schema.users.id,
      name: schema.users.name,
      email: schema.users.email,
      role: schema.users.role,
      active: schema.users.active,
      mustChangePassword: schema.users.mustChangePassword,
    })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(and(eq(schema.sessions.id, sha256(token)), gt(schema.sessions.expiresAt, new Date())))
    .limit(1);
  const u = rows[0];
  if (!u || !u.active || u.role === "helper") return null;
  return { id: u.id, name: u.name, email: u.email ?? "", role: u.role, mustChangePassword: u.mustChangePassword };
}

export async function requireUser(): Promise<SessionUser> {
  const u = await getUser();
  if (!u) redirect("/admin/login");
  return u;
}

export async function requireRole(...roles: Role[]): Promise<SessionUser> {
  const u = await requireUser();
  if (!roles.includes(u.role)) redirect("/admin?denied=1");
  return u;
}

export async function clientInfo() {
  const h = await headers();
  return {
    ip: (h.get("x-forwarded-for") ?? h.get("x-real-ip") ?? "").split(",")[0].trim() || null,
    userAgent: h.get("user-agent")?.slice(0, 300) ?? null,
  };
}

/** What each role may open. Used by the sidebar and by every page/action. */
export const can = {
  seeSales: (r: Role) => r === "owner",
  manageStaff: (r: Role) => r === "owner",
  manageSettings: (r: Role) => r === "owner",
  takePayments: (r: Role) => r === "owner" || r === "staff",
  voidPayments: (r: Role) => r === "owner",
  editMembers: (r: Role) => r === "owner" || r === "staff",
  addMeasurements: (_r: Role) => true,
  assignWorkouts: (r: Role) => r !== "helper",
  seeMessages: (r: Role) => r === "owner" || r === "staff",
  runFrontDesk: (r: Role) => r === "owner" || r === "staff", // attendance, enquiries, WhatsApp inbox
};
