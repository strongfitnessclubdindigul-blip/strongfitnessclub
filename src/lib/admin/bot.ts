import "server-only";
import { and, asc, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { gym } from "@/data/gym";
import { getDb, schema } from "../db";
import { fmtDate, isoDate, rupees, statusFor } from "./util";
import { sendMenu, sendText, waConnected, type WaSettings } from "./whatsapp";

/**
 * WhatsApp chatbot. A person writes to the gym number, gets a greeting with a menu,
 * taps an item and gets the answer. The owner edits everything in Admin → Chatbot.
 */
export type BotKind = "text" | "prices" | "membership" | "talk";
export type BotItem = { id: string; title: string; kind: BotKind; text: string };
export type BotSettings = { greeting: string; button: string; quietHours: number; items: BotItem[] };

export const botKinds: Record<BotKind, string> = {
  text: "Send this text",
  prices: "Send the price list, then this text",
  membership: "Send the member's own plan and card, then this text",
  talk: "Ask for a call back (adds to Enquiries)",
};

export const defaultBot: BotSettings = {
  greeting: `Hi {name}, welcome to ${gym.name}, ${gym.address.city}! 💪\nHow can we help you today? Tap the menu and choose.`,
  button: "Open menu",
  quietHours: 12,
  items: [
    { id: "prices", title: "Membership prices", kind: "prices", text: `Every plan includes a diet plan, a workout chart and a weekly body checkup.\nSee more: ${gym.url}/#pricing` },
    { id: "pt", title: "Personal training", kind: "text", text: `One-on-one training with your own coach, gym membership included.\nDetails: ${gym.url}/#pricing\nReply "talk" and we will call you.` },
    { id: "timings", title: "Timings", kind: "text", text: gym.hours.lines.map((l) => `${l.days}: ${l.time}`).join("\n") },
    { id: "location", title: "Location", kind: "text", text: `${gym.address.line1}, ${gym.address.line2}, ${gym.address.city} ${gym.address.pincode}\nMap: ${gym.mapLink}` },
    { id: "photos", title: "Gym photos", kind: "text", text: `Photos on our website: ${gym.url}\nInstagram: ${gym.social.instagram}` },
    { id: "member", title: "My membership", kind: "membership", text: "" },
    { id: "talk", title: "Talk to us", kind: "talk", text: `Thank you! Our team will call you soon. You can also call ${gym.phone}.` },
  ],
};

export async function getBot(): Promise<BotSettings> {
  const db = await getDb();
  const row = (await db.select().from(schema.settings).where(eq(schema.settings.key, "bot")).limit(1))[0];
  return { ...defaultBot, ...((row?.value ?? {}) as Partial<BotSettings>) };
}

export async function saveBot(value: BotSettings) {
  const db = await getDb();
  await db.insert(schema.settings).values({ key: "bot", value }).onConflictDoUpdate({ target: schema.settings.key, set: { value } });
}

/* ───────────── Understanding a message ───────────── */

const MENU_WORDS = /^(hi+|hii+|hello+|hey+|hai|menu|start|vanakkam|வணக்கம்|good (morning|evening|afternoon))\b/i;
const HINTS: [RegExp, (i: BotItem) => boolean][] = [
  [/personal|trainer|\bpt\b/i, (i) => i.id === "pt"],
  [/price|fees?\b|cost|rate|plan|package|offer|evlo|evalo|amount/i, (i) => i.kind === "prices"],
  [/tim(e|ing)|open|close|sunday/i, (i) => i.id === "timings"],
  [/where|location|address|map|enga/i, (i) => i.id === "location"],
  [/photo|picture|image/i, (i) => i.id === "photos"],
  [/talk|call|speak|contact/i, (i) => i.kind === "talk"],
  [/expiry|expire|valid|my (plan|membership|card)|renew/i, (i) => i.kind === "membership"],
];

export type Understood = { type: "stop" } | { type: "menu"; asked: boolean } | { type: "item"; item: BotItem };

/** Menu tap (id), item number or title, common words, otherwise the menu. */
export function understand(bot: BotSettings, text: string, tappedId?: string | null): Understood {
  const t = text.trim();
  if (tappedId) {
    const item = bot.items.find((i) => `bot:${i.id}` === tappedId);
    if (item) return { type: "item", item };
  }
  if (/^(stop|unsubscribe)$/i.test(t)) return { type: "stop" };
  if (MENU_WORDS.test(t) && t.length < 30) return { type: "menu", asked: true };
  const n = Number(t);
  const byNumber = Number.isInteger(n) && n >= 1 ? bot.items[n - 1] : undefined;
  const byTitle = bot.items.find((i) => i.title.toLowerCase() === t.toLowerCase());
  const hint = HINTS.find(([re]) => re.test(t));
  const item = byNumber ?? byTitle ?? (hint && bot.items.find(hint[1]));
  return item ? { type: "item", item } : { type: "menu", asked: false };
}

type BotMember = { id: number; name: string; code: string; cardToken: string } | undefined;

export async function itemReply(item: BotItem, member: BotMember) {
  const db = await getDb();
  const parts: string[] = [];
  if (item.kind === "prices") {
    const plans = await db.select().from(schema.plans).where(eq(schema.plans.active, true)).orderBy(asc(schema.plans.sort));
    parts.push(["Our plans:", ...plans.map((p) => `• ${p.name} (${p.months} month${p.months > 1 ? "s" : ""}): ${rupees(p.price)}`)].join("\n"));
  }
  if (item.kind === "membership") {
    if (!member) parts.push("We couldn't find a membership for this WhatsApp number. Please message us from the number you gave at the front desk, or ask the front desk to update it.");
    else {
      const rows = await db.select().from(schema.memberships).where(eq(schema.memberships.memberId, member.id)).orderBy(desc(schema.memberships.endDate));
      const today = isoDate();
      const plan = rows.find((r) => r.kind === "membership");
      const pt = rows.find((r) => r.kind === "pt" && !r.stoppedAt && r.endDate >= today);
      const over = statusFor(plan?.endDate, today) === "expired";
      parts.push(
        [
          `Hi ${member.name} (${member.code})`,
          plan ? `${plan.planName}: ${over ? "ended on" : "valid till"} ${fmtDate(plan.endDate)}` : "No gym plan yet.",
          pt ? `Personal training till ${fmtDate(pt.endDate)}` : null,
          `Your card: ${gym.url}/card/${member.cardToken}`,
        ]
          .filter(Boolean)
          .join("\n"),
      );
    }
  }
  if (item.text.trim()) parts.push(item.text.trim());
  return parts.join("\n\n") || item.title;
}

export const greetingFor = (bot: BotSettings, name: string | null | undefined) => bot.greeting.replace(/ ?\{name\}/g, name ? ` ${name.split(" ")[0]}` : "");

/** Numbers in WhatsApp style (9198…) → the 10 digits staff type. */
export const localPhone = (waId: string) => (/^91[6-9]\d{9}$/.test(waId) ? waId.slice(2) : waId);

/* ───────────── Conversation log ───────────── */

export async function logOut(waId: string, body: string, opts: { memberId?: number | null; byUser?: number | null; messageId?: string | null; type?: string }) {
  const db = await getDb();
  await db.insert(schema.waInbound).values({ waId, body, type: opts.type ?? "text", direction: "out", memberId: opts.memberId ?? null, byUser: opts.byUser ?? null, messageId: opts.messageId ?? null });
}

/** Adds the sender to Enquiries, or updates the open one. Members are added only when they ask for a call. */
async function trackEnquiry(waId: string, name: string | null, interest: string | null, wantsCall: boolean, memberId: number | null) {
  if (memberId && !wantsCall) return;
  const db = await getDb();
  const phone = localPhone(waId);
  const open = (
    await db
      .select({ id: schema.enquiries.id })
      .from(schema.enquiries)
      .where(and(eq(schema.enquiries.phone, phone), inArray(schema.enquiries.status, ["new", "contacted", "visited"])))
      .limit(1)
  )[0];
  if (open) {
    await db
      .update(schema.enquiries)
      .set({ updatedAt: new Date(), ...(interest ? { interest } : {}), ...(wantsCall ? { wantsCall: true, followUpOn: isoDate() } : {}) })
      .where(eq(schema.enquiries.id, open.id));
  } else {
    await db.insert(schema.enquiries).values({ name, phone, source: "whatsapp", interest, wantsCall, memberId, followUpOn: isoDate() });
  }
}

/** Runs for every new incoming message, after it has been saved. */
export async function handleIncoming(msg: { waId: string; name: string | null; text: string | null; tappedId?: string | null }, wa: WaSettings) {
  const db = await getDb();
  const phone = localPhone(msg.waId);
  const member = (
    await db
      .select({ id: schema.members.id, name: schema.members.name, code: schema.members.code, cardToken: schema.members.cardToken })
      .from(schema.members)
      .where(sql`right(regexp_replace(${schema.members.phone}, '\\D', '', 'g'), 10) = ${phone.slice(-10)}`)
      .orderBy(desc(schema.members.createdAt))
      .limit(1)
  )[0];
  const bot = await getBot();
  const u = understand(bot, msg.text ?? "", msg.tappedId);

  // Opting out of offers must work even when the chatbot is off
  if (u.type === "stop" && member) await db.update(schema.members).set({ consentOffers: false }).where(eq(schema.members.id, member.id));
  if (u.type !== "stop") await trackEnquiry(msg.waId, msg.name, u.type === "item" ? u.item.title : null, u.type === "item" && u.item.kind === "talk", member?.id ?? null);
  if (!wa.botEnabled || !waConnected(wa)) return;

  const send = async (body: string, menu = false) => {
    const id = menu ? await sendMenu(wa, msg.waId, body, bot.button, bot.items.map((i) => ({ id: `bot:${i.id}`, title: i.title }))) : await sendText(wa, msg.waId, body);
    await logOut(msg.waId, body, { memberId: member?.id, messageId: id, type: menu ? "menu" : "text" });
  };

  if (u.type === "stop") return send("Done. You won't get offers from us anymore. Receipts and renewal reminders will still come.");
  if (u.type === "item") return send(`${await itemReply(u.item, member)}\n\nReply "menu" to see all options.`);
  if (!bot.items.length) return;
  if (!u.asked) {
    // Someone is chatting normally: stay quiet if staff replied, they asked for a call, or they just saw the menu
    const since = new Date(Date.now() - Math.max(1, bot.quietHours) * 3600_000);
    const recent = await db
      .select({ type: schema.waInbound.type, byUser: schema.waInbound.byUser, at: schema.waInbound.at })
      .from(schema.waInbound)
      .where(and(eq(schema.waInbound.waId, msg.waId), eq(schema.waInbound.direction, "out"), gte(schema.waInbound.at, since)))
      .orderBy(desc(schema.waInbound.at));
    if (recent.length) return;
  }
  await send(greetingFor(bot, member?.name ?? msg.name), true);
}

/** Open enquiries that need attention today (dashboard badge). */
export async function dueEnquiries() {
  const db = await getDb();
  const today = isoDate();
  return db
    .select()
    .from(schema.enquiries)
    .where(and(inArray(schema.enquiries.status, ["new", "contacted", "visited"]), sql`(${schema.enquiries.followUpOn} is null or ${schema.enquiries.followUpOn} <= ${today})`))
    .orderBy(desc(schema.enquiries.wantsCall), asc(schema.enquiries.followUpOn), desc(schema.enquiries.createdAt))
    .limit(50);
}
