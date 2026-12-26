import "server-only";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { gym } from "@/data/gym";
import { getDb, schema } from "../db";
import { getEmail, getSettings, type EmailSettings } from "./settings";
import { waNumber } from "./util";
import { getWa, sendTemplate, sendText, waConnected, type WaSettings } from "./whatsapp";

/**
 * Outgoing messages (email + WhatsApp).
 *
 * Every message is first written to the `messages` table (the outbox), then sent:
 * - Email: from the gym's Gmail once its app password is saved in Settings (free: about 500 a day).
 *   Without it the message stays "pending" and can be re-sent from Admin → Messages.
 * - When the auto-message switch is off, nothing is sent by itself: everything waits in the outbox.
 * - WhatsApp: through the Cloud API when connected, using the approved template saved for
 *   that kind of message, or plain text (24-hour rule) when there is none. Otherwise it
 *   stays "pending" with a one-tap wa.me link. Nothing is ever lost.
 */

type Outgoing = {
  memberId?: number | null;
  channel: "email" | "whatsapp";
  to: string;
  template: string;
  subject?: string;
  body: string;
  /** Values for {{1}}, {{2}}… of the approved WhatsApp template (see templateGuide). */
  params?: string[];
};

/** Which approved template (Admin → WhatsApp) carries which kind of message. */
const templateFor = (wa: WaSettings, kind: string) => {
  const k = kind.split(":")[0];
  const map: Record<string, string | undefined> = { welcome: wa.templates.welcome, receipt: wa.templates.receipt, reminder: wa.templates.reminder, measurement: wa.templates.report, offer: wa.templates.offer, due: wa.templates.due, diet: wa.templates.plan, workout: wa.templates.plan };
  return map[k]?.trim() || null;
};

export async function emailConfigured() {
  const e = await getEmail();
  return Boolean(e.address && e.appPassword);
}
export async function whatsappConfigured() {
  return waConnected(await getWa());
}

/** Public base URL of this site for links inside messages (works locally and on Vercel). */
export async function baseUrl() {
  // Live: always the real domain (the daily job is called on a *.vercel.app address)
  if (process.env.VERCEL_ENV === "production") return gym.url;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) return gym.url;
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

type MailOptions = { replyTo?: string; unsubscribe?: boolean };

/** Sends one email through Gmail, from the gym's own address. */
export async function sendEmail(cfg: EmailSettings, to: string, subject: string, body: string, o: MailOptions = {}) {
  const { createTransport } = await import("nodemailer");
  const auth = { user: cfg.address, pass: cfg.appPassword };
  const timeouts = { connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000 };
  // EMAIL_TEST_PORT is only for testing against a local stand-in for Gmail
  const testPort = Number(process.env.EMAIL_TEST_PORT);
  const mail = createTransport(testPort ? { host: "127.0.0.1", port: testPort, auth, ...timeouts } : { host: "smtp.gmail.com", port: 465, secure: true, auth, ...timeouts });
  try {
    await mail.sendMail({
      from: { name: gym.name, address: cfg.address },
      to: { name: "", address: to },
      replyTo: o.replyTo ? { name: "", address: o.replyTo } : undefined,
      subject: subject.replace(/[\r\n]+/g, " "),
      text: body,
      html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#111">${body
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/\n/g, "<br>")
        .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>')}</div>`,
      ...(o.unsubscribe ? { list: { unsubscribe: { url: `mailto:${cfg.address}?subject=STOP` } } } : {}),
    });
  } catch (e) {
    const { code, responseCode, message } = e as { code?: string; responseCode?: number; message?: string };
    if (code === "EAUTH") throw new Error("Gmail did not accept the app password. Create a new one and save it in Settings.");
    if (responseCode === 550 && /limit|quota/i.test(message ?? "")) throw new Error("Gmail's daily sending limit is reached. Try again tomorrow.");
    if (code === "ETIMEDOUT" || code === "ESOCKET" || code === "ECONNECTION" || code === "EDNS") throw new Error("Could not reach Gmail. Check the internet connection and try again.");
    throw new Error(`Gmail: ${message ?? "could not send"}`);
  }
}

/** Try to deliver one queued message and record the result. */
export async function deliver(id: number) {
  const db = await getDb();
  const m = (await db.select().from(schema.messages).where(eq(schema.messages.id, id)).limit(1))[0];
  if (!m || m.status === "sent") return;
  try {
    if (m.channel === "email") {
      const cfg = await getEmail();
      if (!cfg.appPassword) {
        await db.update(schema.messages).set({ status: "pending", error: "Email sending is not connected yet (Settings → Email connection)." }).where(eq(schema.messages.id, id));
        return;
      }
      await sendEmail(cfg, m.to, m.subject ?? gym.name, m.body, { unsubscribe: m.offerId !== null });
    } else {
      const wa = await getWa();
      const to = waNumber(m.to);
      if (!waConnected(wa) || !to) {
        await db.update(schema.messages).set({ status: "pending", error: "Send from WhatsApp with the one-tap button." }).where(eq(schema.messages.id, id));
        return;
      }
      try {
        const template = m.params?.length ? templateFor(wa, m.template) : null;
        const waMessageId = template ? await sendTemplate(wa, to, template, m.params!) : await sendText(wa, to, m.body);
        await db.update(schema.messages).set({ waMessageId }).where(eq(schema.messages.id, id));
      } catch (e) {
        // Stays in the outbox so staff can still send it with one tap
        await db.update(schema.messages).set({ status: "pending", error: String((e as Error).message).slice(0, 300) }).where(eq(schema.messages.id, id));
        return;
      }
    }
    await db.update(schema.messages).set({ status: "sent", sentAt: new Date(), error: null }).where(eq(schema.messages.id, id));
  } catch (e) {
    await db.update(schema.messages).set({ status: "failed", error: String((e as Error).message ?? e).slice(0, 300) }).where(eq(schema.messages.id, id));
  }
}

export async function queue(msg: Outgoing) {
  const db = await getDb();
  const [row] = await db.insert(schema.messages).values({ ...msg, memberId: msg.memberId ?? null, subject: msg.subject ?? null }).returning({ id: schema.messages.id });
  if ((await getSettings()).autoSend) await deliver(row.id);
  else await db.update(schema.messages).set({ error: "Auto messages are off. Send it from here." }).where(eq(schema.messages.id, row.id));
  return row.id;
}

/** wa.me link that opens WhatsApp with the message typed in. */
export function waLink(phone: string, text: string) {
  const n = waNumber(phone);
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : null;
}

/* ───────────────────────────── Message templates ───────────────────────────── */

export const templates = {
  welcome: (p: { name: string; code: string; plan?: string; validTill?: string; cardUrl: string }) => ({
    params: [p.name, p.code, p.plan ? `${p.plan}${p.validTill ? ` till ${p.validTill}` : ""}` : "No plan yet", p.cardUrl],
    subject: `Welcome to ${gym.name} – your Member ID ${p.code}`,
    body: [
      `Hi ${p.name},`,
      ``,
      `Welcome to ${gym.name}! Your membership is ready.`,
      ``,
      `Member ID: ${p.code}`,
      p.plan ? `Plan: ${p.plan}` : null,
      p.validTill ? `Valid till: ${p.validTill}` : null,
      ``,
      `Your membership card (show this QR at the front desk):`,
      p.cardUrl,
      ``,
      `Timings: ${gym.hours.lines.map((h) => `${h.days} ${h.time}`).join("; ")}.`,
      `See you at the gym!`,
      `– Team ${gym.name}`,
    ]
      .filter((l) => l !== null)
      .join("\n"),
  }),
  receipt: (p: { name: string; docTitle: string; docNo: string; amount: string; description: string; mode: string; validTill?: string; balance?: string; receiptUrl: string }) => ({
    params: [p.name, `${p.amount} (${p.mode})`, `${p.description}${p.balance ? ` (balance ${p.balance})` : ""}`, p.receiptUrl],
    subject: `${p.docTitle} ${p.docNo} – ${gym.name}`,
    body: [
      `Hi ${p.name},`,
      ``,
      `We have received ${p.amount} (${p.mode}) for ${p.description}. Thank you!`,
      p.validTill ? `Membership valid till: ${p.validTill}` : null,
      p.balance ? `Balance to pay: ${p.balance}` : null,
      ``,
      `${p.docTitle} ${p.docNo}:`,
      p.receiptUrl,
      ``,
      `– Team ${gym.name}`,
    ]
      .filter((l) => l !== null)
      .join("\n"),
  }),
  due: (p: { name: string; amount: string; plan: string; when: string; pay: string[]; cardUrl: string }) => ({
    params: [p.name, p.amount, p.plan, p.when, p.pay.length ? p.pay.join(" or ") : "the front desk"],
    subject: `Balance ${p.amount} – ${gym.name}`,
    body: [`Hi ${p.name},`, ``, `${p.amount} is pending for your ${p.plan} plan at ${gym.name} (${p.when}).`, `Please pay at the front desk${p.pay.length ? " or here:" : "."}`, ...p.pay, ``, `Your card: ${p.cardUrl}`, `Thank you! – Team ${gym.name}`].join("\n"),
  }),
  measurement: (p: { name: string; date: string; lines: string[] }) => ({
    params: [p.name, p.date, p.lines.join(", ")],
    subject: `Your body check – ${p.date}`,
    body: [`Hi ${p.name}, here is your body check for ${p.date}:`, ``, ...p.lines, ``, `Keep going! – Team ${gym.name}`].join("\n"),
  }),
};
