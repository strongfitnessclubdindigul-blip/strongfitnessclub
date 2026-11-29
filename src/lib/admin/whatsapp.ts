import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb, schema } from "../db";

/**
 * WhatsApp Cloud API connection (Meta). Saved by the owner in
 * Admin → Settings → WhatsApp. The access token and app secret are stored
 * server-side only and never sent back to the browser.
 */
export type WaSettings = {
  enabled: boolean; // master switch for automatic sending
  botEnabled: boolean; // auto-replies (next phase)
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
  templates: { welcome: string; receipt: string; reminder: string; report: string; language: string };
};

export const defaultWa: WaSettings = {
  enabled: false,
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
  templates: { welcome: "", receipt: "", reminder: "", report: "", language: "en" },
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

export const waReady = (wa: WaSettings) => Boolean(wa.enabled && wa.accessToken && wa.phoneNumberId);

const graph = (wa: WaSettings, path: string) => `https://graph.facebook.com/${wa.graphVersion || "v23.0"}/${path}`;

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

/**
 * Free-form text. Meta delivers it only within 24 hours of the member's last
 * message to the gym; outside that window an approved template is required,
 * so the caller keeps the message in the outbox for one-tap sending instead.
 */
export async function sendText(wa: WaSettings, to: string, body: string) {
  const res = await fetch(graph(wa, `${wa.phoneNumberId}/messages`), {
    method: "POST",
    headers: { Authorization: `Bearer ${wa.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to, type: "text", text: { preview_url: true, body: body.slice(0, 4000) } }),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: { message?: string; code?: number } };
  if (!res.ok) {
    const outside = data.error?.code === 131047 || /re-engagement|24 hours/i.test(data.error?.message ?? "");
    throw new Error(outside ? "Member hasn't messaged in 24 hours; needs an approved template. Send with one tap instead." : data.error?.message ?? `Meta returned ${res.status}`);
  }
}

/** Meta signs every webhook call with the app secret (X-Hub-Signature-256). */
export function validSignature(appSecret: string, raw: string, header: string | null) {
  if (!appSecret || !header?.startsWith("sha256=")) return false;
  const expected = Buffer.from(createHmac("sha256", appSecret).update(raw).digest("hex"));
  const got = Buffer.from(header.slice(7));
  return expected.length === got.length && timingSafeEqual(expected, got);
}
