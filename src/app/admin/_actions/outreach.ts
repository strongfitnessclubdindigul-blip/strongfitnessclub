"use server";

import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb, schema } from "@/lib/db";
import type { EnquirySource, EnquiryStatus, OfferAudience } from "@/lib/db/schema";
import { can, requireRole, requireUser } from "@/lib/auth";
import { audit } from "@/lib/admin/records";
import { deliver } from "@/lib/admin/notify";
import { botKinds, defaultBot, getBot, greetingFor, itemReply, localPhone, logOut, saveBot, understand, type BotItem, type BotKind } from "@/lib/admin/bot";
import { getWa, sendText, waConnected } from "@/lib/admin/whatsapp";
import { offerAudience, offerText } from "@/lib/admin/offers";
import { fmtDate, isoDate, waNumber } from "@/lib/admin/util";

type Result = { error?: string; ok?: string } | undefined;
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

/* ───────────── Enquiries (owner + staff) ───────────── */

const SOURCES: EnquirySource[] = ["walk-in", "phone", "whatsapp", "instagram", "website", "other"];
const STATUSES: EnquiryStatus[] = ["new", "contacted", "visited", "joined", "closed"];

export async function addEnquiry(_: Result, f: FormData): Promise<Result> {
  const me = await requireUser();
  if (!can.runFrontDesk(me.role)) return { error: "You don't have permission to add enquiries." };
  const name = str(f, "name");
  const wa = waNumber(str(f, "phone"));
  const source = str(f, "source") as EnquirySource;
  const followUpOn = str(f, "followUpOn");
  if (name.length < 2) return { error: "Enter the person's name." };
  if (!wa) return { error: "Enter a valid 10-digit mobile number." };
  if (!SOURCES.includes(source)) return { error: "Choose how they contacted you." };
  if (followUpOn && !isDate(followUpOn)) return { error: "Pick a valid follow-up date." };
  const db = await getDb();
  const phone = localPhone(wa);
  const dup = (
    await db
      .select({ name: schema.enquiries.name })
      .from(schema.enquiries)
      .where(and(eq(schema.enquiries.phone, phone), sql`${schema.enquiries.status} in ('new', 'contacted', 'visited')`))
      .limit(1)
  )[0];
  if (dup) return { error: `This number already has an open enquiry${dup.name ? ` (${dup.name})` : ""}. Update that one below.` };
  const [e] = await db
    .insert(schema.enquiries)
    .values({ name, phone, source, interest: str(f, "interest") || null, notes: str(f, "notes") || null, followUpOn: followUpOn || null, createdBy: me.id })
    .returning({ id: schema.enquiries.id });
  await audit(me.id, "create", "enquiry", e.id);
  revalidatePath("/admin/enquiries");
  return { ok: `${name} added.` };
}

export async function updateEnquiry(id: number, _: Result, f: FormData): Promise<Result> {
  const me = await requireUser();
  if (!can.runFrontDesk(me.role)) return { error: "You don't have permission to change enquiries." };
  const status = str(f, "status") as EnquiryStatus;
  const followUpOn = str(f, "followUpOn");
  if (!STATUSES.includes(status)) return { error: "Choose a status." };
  if (followUpOn && !isDate(followUpOn)) return { error: "Pick a valid follow-up date." };
  const db = await getDb();
  await db
    .update(schema.enquiries)
    .set({ name: str(f, "name") || null, status, notes: str(f, "notes") || null, followUpOn: followUpOn || null, updatedAt: new Date(), ...(status !== "new" ? { wantsCall: false } : {}) })
    .where(eq(schema.enquiries.id, id));
  await audit(me.id, "update", "enquiry", id, { status });
  revalidatePath("/admin/enquiries");
  return { ok: "Saved." };
}

/* ───────────── WhatsApp inbox (owner + staff) ───────────── */

export async function replyWhatsapp(waId: string, _: Result, f: FormData): Promise<Result> {
  const me = await requireUser();
  if (!can.runFrontDesk(me.role)) return { error: "You don't have permission to reply." };
  const body = str(f, "body");
  if (!body) return { error: "Type a reply." };
  if (!/^\d{8,15}$/.test(waId)) return { error: "This number is not valid." };
  const wa = await getWa();
  if (!waConnected(wa)) return { error: "WhatsApp is not connected yet. Use “Open in WhatsApp” instead." };
  try {
    const messageId = await sendText(wa, waId, body);
    const db = await getDb();
    const member = (await db.select({ id: schema.members.id }).from(schema.members).where(eq(schema.members.phone, localPhone(waId))).limit(1))[0];
    await logOut(waId, body, { byUser: me.id, messageId, memberId: member?.id });
    await db
      .update(schema.enquiries)
      .set({ status: "contacted", wantsCall: false, updatedAt: new Date() })
      .where(and(eq(schema.enquiries.phone, localPhone(waId)), eq(schema.enquiries.status, "new")));
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath("/admin/inbox");
  return { ok: "Sent." };
}

/* ───────────── Chatbot (owner) ───────────── */

export async function saveChatbot(_: Result, f: FormData): Promise<Result> {
  const me = await requireRole("owner");
  const greeting = str(f, "greeting");
  const button = str(f, "button");
  const quietHours = Number(str(f, "quietHours"));
  if (greeting.length < 5) return { error: "Write a greeting." };
  if (greeting.length > 900) return { error: "Keep the greeting under 900 characters." };
  if (!button || button.length > 20) return { error: "The button text must be 1 to 20 characters." };
  if (!Number.isInteger(quietHours) || quietHours < 1 || quietHours > 72) return { error: "Quiet hours must be between 1 and 72." };
  const items: BotItem[] = [];
  for (let i = 0; i < 10; i++) {
    const title = str(f, `title_${i}`);
    if (!title) continue;
    const kind = str(f, `kind_${i}`) as BotKind;
    const text = str(f, `text_${i}`);
    if (title.length > 24) return { error: `“${title}” is too long. WhatsApp allows 24 characters.` };
    if (!(kind in botKinds)) return { error: `Choose what “${title}” does.` };
    if (kind === "text" && !text) return { error: `Write the reply for “${title}”.` };
    if (text.length > 3000) return { error: `The reply for “${title}” is too long.` };
    if (items.some((x) => x.title.toLowerCase() === title.toLowerCase())) return { error: `“${title}” is in the menu twice.` };
    const id = str(f, `id_${i}`).replace(/[^a-z0-9-]/g, "") || title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 30) || `item-${i}`;
    items.push({ id: items.some((x) => x.id === id) ? `${id}-${i}` : id, title, kind, text });
  }
  if (!items.length) return { error: "Keep at least one menu item." };
  await saveBot({ greeting, button, quietHours, items });
  await audit(me.id, "update", "settings", "chatbot", { items: items.length });
  revalidatePath("/admin/settings/chatbot");
  return { ok: "Chatbot saved." };
}

export async function resetChatbot(): Promise<Result> {
  const me = await requireRole("owner");
  await saveBot(defaultBot);
  await audit(me.id, "reset", "settings", "chatbot");
  redirect(`/admin/settings/chatbot?reset=${Date.now()}`);
}

/** "Try it" box: shows the bot's answer without sending anything. */
export async function tryChatbot(text: string): Promise<{ reply: string; menu?: string[]; button?: string }> {
  await requireRole("owner");
  const bot = await getBot();
  const u = understand(bot, text);
  if (u.type === "stop") return { reply: "Done. You won't get offers from us anymore. Receipts and renewal reminders will still come." };
  if (u.type === "item") return { reply: await itemReply(u.item, undefined) };
  return { reply: greetingFor(bot, "Ravi"), menu: bot.items.map((i) => i.title), button: bot.button };
}

/* ───────────── Offers (owner) ───────────── */

const AUDIENCES: OfferAudience[] = ["all", "active", "expiring", "expired"];

/** Saves the offer and puts one message per person into the outbox. Sending happens in small batches. */
export async function createOffer(_: Result, f: FormData): Promise<Result> {
  const me = await requireRole("owner");
  const title = str(f, "title");
  const body = str(f, "body");
  const code = str(f, "code").toUpperCase();
  const validTill = str(f, "validTill");
  const audience = str(f, "audience") as OfferAudience;
  const viaWhatsapp = f.get("viaWhatsapp") === "on";
  const viaEmail = f.get("viaEmail") === "on";
  if (title.length < 3) return { error: "Give the offer a title." };
  if (body.length < 10) return { error: "Write the offer in a sentence or two." };
  if (body.length > 700) return { error: "Keep the offer text under 700 characters." };
  if (code && !/^[A-Z0-9-]{3,20}$/.test(code)) return { error: "Offer code: 3 to 20 letters or numbers." };
  if (!isDate(validTill) || validTill < isoDate()) return { error: "Pick the last date of the offer (today or later)." };
  if (!AUDIENCES.includes(audience)) return { error: "Choose who gets it." };
  if (!viaWhatsapp && !viaEmail) return { error: "Choose WhatsApp, email or both." };

  const people = await offerAudience(audience);
  const targets = people.flatMap((m) => [
    ...(viaWhatsapp && m.consentWhatsapp && waNumber(m.phone) ? [{ m, channel: "whatsapp" as const, to: m.phone }] : []),
    ...(viaEmail && m.email ? [{ m, channel: "email" as const, to: m.email }] : []),
  ]);
  if (!targets.length) return { error: "Nobody in this group has agreed to get offers on the channels you chose. Members agree in their form (“Offers”)." };

  const db = await getDb();
  const [offer] = await db
    .insert(schema.offers)
    .values({ title, code: code || null, body, validTill, audience, createdBy: me.id })
    .returning();
  const till = fmtDate(validTill);
  const rows = targets.map(({ m, channel, to }) => ({
    memberId: m.id,
    channel,
    to,
    template: "offer",
    subject: title,
    body: offerText({ name: m.name, title, body, code, till, channel }),
    params: [m.name, `${title}. ${body}${code ? ` Use code ${code}.` : ""}`, till],
    offerId: offer.id,
  }));
  for (let i = 0; i < rows.length; i += 200) await db.insert(schema.messages).values(rows.slice(i, i + 200));
  await audit(me.id, "create", "offer", offer.id, { title, audience, messages: rows.length });
  revalidatePath("/admin/offers");
  const n = new Set(targets.map((t) => t.m.id)).size;
  return { ok: `Offer ready for ${n} member${n === 1 ? "" : "s"}. Tap “Send now” on it below.` };
}

/**
 * Sends the next few messages of an offer. The page keeps calling this until nothing is
 * left, so hundreds of messages never hit Vercel's time limit. A message that can't be
 * sent gets a reason (deliver) and is not picked again unless `retry` is set.
 */
export async function sendOfferBatch(offerId: number, retry = false): Promise<{ left: number; error?: string }> {
  const me = await requireRole("owner");
  const db = await getDb();
  const mine = and(eq(schema.messages.offerId, offerId), sql`${schema.messages.status} in ('pending', 'failed')`);
  if (retry) {
    await db.update(schema.messages).set({ error: null, status: "pending" }).where(mine);
    await audit(me.id, "send", "offer", offerId);
  }
  const next = await db
    .select({ id: schema.messages.id })
    .from(schema.messages)
    .where(and(eq(schema.messages.offerId, offerId), eq(schema.messages.status, "pending"), isNull(schema.messages.error)))
    .orderBy(asc(schema.messages.id))
    .limit(10);
  // Three at a time: Gmail refuses many connections at once
  for (let i = 0; i < next.length; i += 3) await Promise.all(next.slice(i, i + 3).map((m) => deliver(m.id)));
  const [{ left }] = await db
    .select({ left: sql<number>`count(*)::int` })
    .from(schema.messages)
    .where(and(eq(schema.messages.offerId, offerId), eq(schema.messages.status, "pending"), isNull(schema.messages.error)));
  if (!left) revalidatePath("/admin/offers");
  return { left };
}

/** Stops an offer: everything not sent yet is skipped. */
export async function cancelOffer(offerId: number) {
  const me = await requireRole("owner");
  const db = await getDb();
  await db.update(schema.messages).set({ status: "skipped" }).where(and(eq(schema.messages.offerId, offerId), sql`${schema.messages.status} in ('pending', 'failed')`));
  await audit(me.id, "cancel", "offer", offerId);
  revalidatePath("/admin/offers");
}
