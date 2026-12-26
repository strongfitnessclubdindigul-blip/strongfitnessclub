import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { getSettings } from "@/lib/admin/settings";
import { baseUrl, queue } from "@/lib/admin/notify";
import { addDays, fmtDate, isoDate, rupees } from "@/lib/admin/util";
import { gym } from "@/data/gym";

/**
 * Daily renewal reminders. Vercel Cron calls this once a day (see vercel.json) with
 * `Authorization: Bearer $CRON_SECRET`. For every "days before expiry" value in
 * Settings, members whose latest gym plan ends on that day get a reminder by email
 * and WhatsApp. Each reminder is sent once (tracked in the messages table).
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });

  const s = await getSettings();
  if (!s.notify.reminders) return Response.json({ skipped: "Reminders are turned off in Settings." });

  const db = await getDb();
  const today = isoDate();
  const all = await db.select().from(schema.memberships).where(eq(schema.memberships.kind, "membership"));
  // Latest gym plan per member
  const latest = new Map<number, (typeof all)[number]>();
  for (const ms of all) if (!latest.has(ms.memberId) || latest.get(ms.memberId)!.endDate < ms.endDate) latest.set(ms.memberId, ms);

  const plans = await db.select().from(schema.plans).where(and(eq(schema.plans.active, true), eq(schema.plans.kind, "membership")));
  const cheapest = plans.sort((a, b) => a.months - b.months)[0];
  const pay = [
    s.upiId ? `UPI: ${s.upiId}${s.upiName ? ` (${s.upiName})` : ""}` : null,
    s.bankAccount ? `Bank: ${s.bankName} A/c ${s.bankAccount}, IFSC ${s.bankIfsc}` : null,
  ].filter(Boolean);
  const site = await baseUrl();

  let queued = 0;
  for (const d of s.reminderDays) {
    const target = addDays(today, d);
    for (const ms of latest.values()) {
      if (ms.endDate !== target) continue;
      const key = `reminder:${ms.id}:${d}`;
      const done = await db.select({ id: schema.messages.id }).from(schema.messages).where(eq(schema.messages.template, key)).limit(1);
      if (done.length) continue;
      const m = (await db.select().from(schema.members).where(eq(schema.members.id, ms.memberId)).limit(1))[0];
      if (!m) continue;
      const when = d > 0 ? `ends on ${fmtDate(ms.endDate)} (in ${d} day${d === 1 ? "" : "s"})` : d === 0 ? "ends today" : `ended on ${fmtDate(ms.endDate)}`;
      const body = [
        `Hi ${m.name},`,
        ``,
        `Your ${gym.name} membership (${m.code}, ${ms.planName}) ${when}.`,
        cheapest ? `Renew from ${rupees(cheapest.price)} at the front desk, or pay online and send us the screenshot:` : `Renew at the front desk or pay online:`,
        ...pay,
        ``,
        `Your card: ${site}/card/${m.cardToken}`,
        `– Team ${gym.name}`,
      ].join("\n");
      const subject = d >= 0 ? `Your membership ${d === 0 ? "ends today" : `ends in ${d} day${d === 1 ? "" : "s"}`}` : "Your membership has ended";
      if (m.email) await queue({ memberId: m.id, channel: "email", to: m.email, template: key, subject, body });
      const params = [m.name, ms.planName, when, pay.length ? pay.join(" or ") : "ask us for the UPI ID", `${site}/card/${m.cardToken}`];
      if (m.consentWhatsapp) await queue({ memberId: m.id, channel: "whatsapp", to: m.phone, template: key, subject, body, params });
      queued++;
    }
  }
  return Response.json({ date: today, membersReminded: queued });
}
