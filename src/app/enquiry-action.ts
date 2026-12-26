"use server";

import { and, desc, eq, gt, sql } from "drizzle-orm";
import { gym } from "@/data/gym";
import { dbConfigured, getDb, schema } from "@/lib/db";
import { sendEmail } from "@/lib/admin/notify";
import { getEmail } from "@/lib/admin/settings";

type Enquiry = { name: string; phone: string; email: string; interest: string; timing: string; message: string; website: string };

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Emails sent by this server in the last hour, so a robot can't use up Gmail's daily limit. */
const recent: number[] = [];
const PER_HOUR = 30;

/** Saves a website enquiry for Admin → Enquiries. `again` = this number already wrote within the hour. */
async function save(phone: string, name: string, interest: string, notes: string): Promise<{ again: boolean }> {
  const db = await getDb();
  const E = schema.enquiries;
  const hourAgo = new Date(Date.now() - 3600_000);
  // Someone who already asked: keep one entry and add the new message to it
  const [open] = await db
    .select({ id: E.id, notes: E.notes, updatedAt: E.updatedAt })
    .from(E)
    .where(and(eq(E.phone, phone), sql`${E.status} in ('new', 'contacted', 'visited')`))
    .orderBy(desc(E.id))
    .limit(1);
  if (open) {
    const text = `Website: ${notes || interest || "asked again"}`;
    await db.update(E).set({ notes: open.notes?.includes(text) ? open.notes : [open.notes, text].filter(Boolean).join("\n").slice(-3000), wantsCall: true, updatedAt: new Date() }).where(eq(E.id, open.id));
    return { again: open.updatedAt > hourAgo };
  }
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(E).where(and(eq(E.source, "website"), gt(E.createdAt, hourAgo)));
  if (n >= PER_HOUR) throw new Error("Too many website enquiries this hour");
  await db.insert(E).values({ name, phone, source: "website", interest: interest || null, notes: notes || null, wantsCall: true });
  return { again: false };
}

/**
 * The website's enquiry form: emailed to the gym and listed in Admin → Enquiries.
 * True when at least one of the two worked; otherwise the form offers WhatsApp.
 */
export async function sendEnquiry(input: Enquiry): Promise<boolean> {
  if (clean(input?.website, 10)) return true; // a robot filled the hidden field
  const name = clean(input?.name, 80).replace(/\s+/g, " ");
  const phone = clean(input?.phone, 20);
  const email = clean(input?.email, 120);
  const interest = clean(input?.interest, 80);
  const timing = clean(input?.timing, 80);
  const message = clean(input?.message, 1500);
  if (name.length < 2 || !/^[6-9]\d{9}$/.test(phone) || (email && !/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(email))) return false;

  let saved = false;
  if (dbConfigured()) {
    try {
      const r = await save(phone, name, interest, [timing && `Batch: ${timing}`, email && `Email: ${email}`, message].filter(Boolean).join("\n"));
      if (r.again) return true; // added to the entry the gym already has an email about
      saved = true;
    } catch (e) {
      console.error("Enquiry could not be saved", (e as Error).message);
    }
  }
  try {
    const cfg = await getEmail();
    const now = Date.now();
    while (recent.length && recent[0] < now - 3600_000) recent.shift();
    if (!cfg.appPassword || recent.length >= PER_HOUR) return saved;
    recent.push(now);
    const lines = [`Name: ${name}`, `Phone: ${phone}`, email && `Email: ${email}`, interest && `Interested in: ${interest}`, timing && `Preferred batch: ${timing}`, message && `\nMessage:\n${message}`, `\nReply on WhatsApp: https://wa.me/91${phone}`];
    const body = `New enquiry from the website\n\n${lines.filter(Boolean).join("\n")}`;
    await sendEmail(cfg, gym.email, `Website enquiry: ${name}${interest ? `, ${interest}` : ""}`, body, { replyTo: email || undefined });
    return true;
  } catch (e) {
    console.error("Enquiry email failed", (e as Error).message);
    return saved;
  }
}
