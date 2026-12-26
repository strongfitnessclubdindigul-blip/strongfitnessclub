import { after } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { getWa, sendError, touchWebhook, validSignature } from "@/lib/admin/whatsapp";
import { handleIncoming, localPhone } from "@/lib/admin/bot";

/**
 * WhatsApp Cloud API webhook.
 * GET  – Meta's one-time verification (hub.verify_token must match Settings → WhatsApp).
 * POST – incoming messages (saved, answered by the chatbot, added to Enquiries) and
 *        delivery failures of messages we sent.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const wa = await getWa();
  if (url.searchParams.get("hub.mode") === "subscribe" && wa.verifyToken && url.searchParams.get("hub.verify_token") === wa.verifyToken) {
    return new Response(url.searchParams.get("hub.challenge") ?? "", { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

type Reply = { id?: string; title?: string };
type Incoming = {
  entry?: {
    changes?: {
      value?: {
        metadata?: { phone_number_id?: string };
        contacts?: { wa_id: string; profile?: { name?: string } }[];
        messages?: { from: string; id: string; type: string; text?: { body?: string }; button?: { text?: string }; interactive?: { list_reply?: Reply; button_reply?: Reply } }[];
        statuses?: { id: string; status: string; errors?: { code?: number; title?: string; message?: string }[] }[];
      };
    }[];
  }[];
};

export async function POST(req: Request) {
  const raw = await req.text();
  const wa = await getWa();
  if (!validSignature(wa.appSecret, raw, req.headers.get("x-hub-signature-256"))) return new Response("Invalid signature", { status: 401 });

  let data: Incoming;
  try {
    data = JSON.parse(raw) as Incoming;
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  const db = await getDb();
  const fresh: Parameters<typeof handleIncoming>[0][] = [];
  for (const entry of data.entry ?? [])
    for (const change of entry.changes ?? []) {
      const v = change.value;
      for (const s of v?.statuses ?? []) {
        if (s.status !== "failed") continue;
        // Meta accepted it earlier but could not deliver: put it back for one-tap sending
        const err = s.errors?.[0];
        await db
          .update(schema.messages)
          .set({ status: "pending", sentAt: null, error: sendError(err?.code, err?.message ?? err?.title ?? "Not delivered").slice(0, 300) })
          .where(eq(schema.messages.waMessageId, s.id));
      }
      for (const msg of v?.messages ?? []) {
        const name = v?.contacts?.find((c) => c.wa_id === msg.from)?.profile?.name ?? null;
        const tapped = msg.interactive?.list_reply ?? msg.interactive?.button_reply;
        const body = msg.text?.body ?? msg.button?.text ?? tapped?.title ?? null;
        const member = (await db.select({ id: schema.members.id }).from(schema.members).where(eq(schema.members.phone, localPhone(msg.from))).limit(1))[0];
        const [added] = await db
          .insert(schema.waInbound)
          .values({ waId: msg.from, name, body, type: msg.type, messageId: msg.id, memberId: member?.id ?? null })
          .onConflictDoNothing()
          .returning({ id: schema.waInbound.id });
        // Meta repeats calls it thinks we missed; answer each message only once
        if (added && msg.type !== "reaction") fresh.push({ waId: msg.from, name, text: body, tappedId: tapped?.id });
      }
    }
  await touchWebhook();
  // Reply after acknowledging, so a slow send never makes Meta retry
  after(async () => {
    for (const m of fresh) await handleIncoming(m, wa).catch((e) => console.error("WhatsApp bot:", (e as Error).message));
  });
  return new Response("OK", { status: 200 });
}
