import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { getDb, schema } from "../db";

/**
 * WhatsApp Cloud API connection (Meta). Saved by the owner in
 * Admin → Settings → WhatsApp. The access token and app secret are stored
 * server-side only and never sent back to the browser.
 */
export type WaSettings = {
  botEnabled: boolean; // auto-replies with the menu
  phoneNumberId: string;
  wabaId: string;
  accessToken: string;
  appSecret: string;
  verifyToken: string;
  graphVersion: string;
  displayNumber: string;
  verifiedName: string;
  lastTestAt: string | null;
  lastTestOk: boolean | null;
  lastTestError: string | null;
  lastWebhookAt: string | null;
  templates: { welcome: string; receipt: string; reminder: string; report: string; offer: string; due: string; plan: string; language: string };
};

/**
 * Text to paste into WhatsApp Manager when creating each template. The number and
 * order of {{n}} must match the `params` that the app sends.
 */
export const templateGuide = [
  { key: "welcome", label: "Welcome", name: "sfc_welcome", category: "Utility", body: "Hi {{1}}, welcome to Strong Fitness Club! Your Member ID is {{2}}. Plan: {{3}}. Your membership card: {{4}} . Please show it at the front desk." },
  { key: "receipt", label: "Payment receipt", name: "sfc_receipt", category: "Utility", body: "Hi {{1}}, we have received {{2}} for {{3}}. Your receipt: {{4}} . Thank you, Team Strong Fitness Club." },
  { key: "reminder", label: "Renewal reminder", name: "sfc_renewal", category: "Utility", body: "Hi {{1}}, your Strong Fitness Club {{2}} plan {{3}}. To renew, pay at the front desk or here: {{4}} . Your card: {{5}} . Thank you." },
  { key: "due", label: "Balance reminder", name: "sfc_balance", category: "Utility", body: "Hi {{1}}, {{2}} is pending for your {{3}} plan at Strong Fitness Club ({{4}}). You can pay here: {{5}} . Thank you." },
  { key: "plan", label: "Diet or workout plan", name: "sfc_plan", category: "Utility", body: "Hi {{1}}, your new {{2}} from Strong Fitness Club is ready. See it here: {{3}} . Ask your trainer if you have any doubt." },
  { key: "report", label: "Progress report", name: "sfc_report", category: "Utility", body: "Hi {{1}}, your body check on {{2}}: {{3}}. Keep going! Team Strong Fitness Club." },
  { key: "offer", label: "Offers", name: "sfc_offer", category: "Marketing", body: "Hi {{1}}, {{2}} Offer valid till {{3}}. Reply STOP if you don't want offers from Strong Fitness Club." },
] as const;

export const defaultWa: WaSettings = {
  botEnabled: true,
  phoneNumberId: "",
  wabaId: "",
  accessToken: "",
  appSecret: "",
  verifyToken: "",
  graphVersion: "v23.0",
  displayNumber: "",
  verifiedName: "",
  lastTestAt: null,
  lastTestOk: null,
  lastTestError: null,
  lastWebhookAt: null,
  templates: { welcome: "", receipt: "", reminder: "", report: "", offer: "", due: "", plan: "", language: "en" },
};

export async function getWa(): Promise<WaSettings> {
  const db = await getDb();
  const row = (await db.select().from(schema.settings).where(eq(schema.settings.key, "whatsapp")).limit(1))[0];
  const saved = (row?.value ?? {}) as Partial<WaSettings>;
  const wa = { ...defaultWa, ...saved, templates: { ...defaultWa.templates, ...(saved.templates ?? {}) } };
  // Environment variables (Vercel) win when present
  if (process.env.WHATSAPP_TOKEN) wa.accessToken = process.env.WHATSAPP_TOKEN;
  if (process.env.WHATSAPP_PHONE_ID) wa.phoneNumberId = process.env.WHATSAPP_PHONE_ID;
  if (process.env.WHATSAPP_APP_SECRET) wa.appSecret = process.env.WHATSAPP_APP_SECRET;
  return wa;
}

export async function saveWa(wa: WaSettings) {
  const db = await getDb();
  if (!wa.verifyToken) wa.verifyToken = randomBytes(16).toString("hex");
  await db.insert(schema.settings).values({ key: "whatsapp", value: wa }).onConflictDoUpdate({ target: schema.settings.key, set: { value: wa } });
}

export const waConnected = (wa: WaSettings) => Boolean(wa.accessToken && wa.phoneNumberId);

/** Records when Meta last called us, without rewriting the other settings. */
export async function touchWebhook() {
  const db = await getDb();
  await db
    .update(schema.settings)
    .set({ value: sql`jsonb_set(${schema.settings.value}, '{lastWebhookAt}', to_jsonb(${new Date().toISOString()}::text))` })
    .where(eq(schema.settings.key, "whatsapp"));
}

// WHATSAPP_API_BASE is only for testing against a local stand-in for Meta
const graph = (wa: WaSettings, path: string) => `${process.env.WHATSAPP_API_BASE || "https://graph.facebook.com"}/${wa.graphVersion || "v23.0"}/${path}`;

/** Checks the token + phone number ID against Meta and returns the business number details. */
export async function testConnection(wa: WaSettings) {
  const res = await fetch(graph(wa, `${wa.phoneNumberId}?fields=display_phone_number,verified_name,quality_rating`), {
    headers: { Authorization: `Bearer ${wa.accessToken}` },
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as { display_phone_number?: string; verified_name?: string; quality_rating?: string; error?: { message?: string } };
  if (!res.ok) throw new Error(data.error?.message ?? `Meta returned ${res.status}`);
  return { displayNumber: data.display_phone_number ?? "", verifiedName: data.verified_name ?? "", quality: data.quality_rating ?? "" };
}

/** Sends one message through the Cloud API and returns Meta's message id. */
async function post(wa: WaSettings, to: string, message: Record<string, unknown>) {
  const res = await fetch(graph(wa, `${wa.phoneNumberId}/messages`), {
    method: "POST",
    headers: { Authorization: `Bearer ${wa.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to, ...message }),
    signal: AbortSignal.timeout(15_000),
  });
  const data = (await res.json().catch(() => ({}))) as { messages?: { id?: string }[]; error?: { message?: string; code?: number } };
  if (!res.ok) throw new Error(sendError(data.error?.code, data.error?.message ?? `Meta returned ${res.status}`));
  return data.messages?.[0]?.id ?? null;
}

export const sendError = (code: number | undefined, message: string) =>
  code === 131047 || /re-engagement|24 hours/i.test(message) ? "Member hasn't messaged in 24 hours; needs an approved template. Send with one tap instead." : message;

/**
 * Free-form text. Meta delivers it only within 24 hours of the member's last
 * message to the gym; outside that window an approved template is required,
 * so the caller keeps the message in the outbox for one-tap sending instead.
 */
export const sendText = (wa: WaSettings, to: string, body: string) => post(wa, to, { type: "text", text: { preview_url: true, body: body.slice(0, 4000) } });

/** Approved template: allowed at any time. Meta rejects empty values, line breaks and long gaps inside them. */
export const sendTemplate = (wa: WaSettings, to: string, name: string, params: string[]) =>
  post(wa, to, {
    type: "template",
    template: {
      name,
      language: { code: wa.templates.language || "en" },
      components: [{ type: "body", parameters: params.map((p) => ({ type: "text", text: p.replace(/\s+/g, " ").trim().slice(0, 900) || "-" })) }],
    },
  });

/** The bot menu, shown in WhatsApp as a list the person can tap (at most 10 rows). */
export const sendMenu = (wa: WaSettings, to: string, body: string, button: string, rows: { id: string; title: string }[]) =>
  post(wa, to, {
    type: "interactive",
    interactive: { type: "list", body: { text: body.slice(0, 1000) }, action: { button: button.slice(0, 20), sections: [{ title: "Menu", rows: rows.slice(0, 10).map((r) => ({ id: r.id, title: r.title.slice(0, 24) })) }] } },
  });

/** Meta signs every webhook call with the app secret (X-Hub-Signature-256). */
export function validSignature(appSecret: string, raw: string, header: string | null) {
  if (!appSecret || !header?.startsWith("sha256=")) return false;
  const expected = Buffer.from(createHmac("sha256", appSecret).update(raw).digest("hex"));
  const got = Buffer.from(header.slice(7));
  return expected.length === got.length && timingSafeEqual(expected, got);
}
