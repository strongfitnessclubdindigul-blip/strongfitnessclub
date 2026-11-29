import { eq, or } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { getWa, saveWa, validSignature } from "@/lib/admin/whatsapp";

/**
 * WhatsApp Cloud API webhook.
 * GET  – Meta's one-time verification (hub.verify_token must match Settings → WhatsApp).
 * POST – incoming messages; saved to wa_inbound and linked to a member when the number matches.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const wa = await getWa();
  if (url.searchParams.get("hub.mode") === "subscribe" && wa.verifyToken && url.searchParams.get("hub.verify_token") === wa.verifyToken) {
    return new Response(url.searchParams.get("hub.challenge") ?? "", { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

type Incoming = {
  entry?: {
    changes?: {
      value?: {
        contacts?: { wa_id: string; profile?: { name?: string } }[];
        messages?: { from: string; id: string; type: string; text?: { body?: string }; button?: { text?: string }; interactive?: { list_reply?: { title?: string }; button_reply?: { title?: string } } }[];
      };
    }[];
  }[];
};

export async function POST(req: Request) {
  const raw = await req.text();
  const wa = await getWa();
  if (!validSignature(wa.appSecret, raw, req.headers.get("x-hub-signature-256"))) return new Response("Invalid signature", { status: 401 });

  const data = JSON.parse(raw) as Incoming;
  const db = await getDb();
  for (const entry of data.entry ?? [])
    for (const change of entry.changes ?? []) {
      const v = change.value;
      for (const msg of v?.messages ?? []) {
        const name = v?.contacts?.find((c) => c.wa_id === msg.from)?.profile?.name ?? null;
        const body = msg.text?.body ?? msg.button?.text ?? msg.interactive?.list_reply?.title ?? msg.interactive?.button_reply?.title ?? null;
        const local = msg.from.replace(/^91/, "");
        const member = (await db.select({ id: schema.members.id }).from(schema.members).where(or(eq(schema.members.phone, local), eq(schema.members.phone, msg.from))).limit(1))[0];
        await db
          .insert(schema.waInbound)
          .values({ waId: msg.from, name, body, type: msg.type, messageId: msg.id, memberId: member?.id ?? null })
          .onConflictDoNothing();
      }
    }
  await saveWa({ ...wa, lastWebhookAt: new Date().toISOString() });
  return new Response("OK", { status: 200 });
}
