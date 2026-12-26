import "server-only";
import { eq, sql } from "drizzle-orm";
import { gym } from "@/data/gym";
import { getDb, schema } from "../db";
import type { OfferAudience } from "../db/schema";
import { isoDate, statusFor } from "./util";

export const audienceLabel: Record<OfferAudience, string> = { all: "Everyone who agreed", active: "Active members", expiring: "Ending within 7 days", expired: "Expired members" };

/** Only members who ticked "offers" in their form. */
export async function offerAudience(audience: OfferAudience) {
  const db = await getDb();
  const today = isoDate();
  const rows = await db
    .select({
      id: schema.members.id,
      name: schema.members.name,
      phone: schema.members.phone,
      email: schema.members.email,
      consentWhatsapp: schema.members.consentWhatsapp,
      endDate: sql<string | null>`(select max(ms.end_date)::text from memberships ms where ms.member_id = ${schema.members.id} and ms.kind = 'membership')`,
    })
    .from(schema.members)
    .where(eq(schema.members.consentOffers, true));
  return rows.filter((r) => {
    const s = statusFor(r.endDate, today);
    return audience === "all" || (audience === "active" ? s === "active" || s === "expiring" : s === audience);
  });
}

export const offerText = (p: { name: string; title: string; body: string; code: string; till: string; channel: "whatsapp" | "email" }) =>
  [
    `Hi ${p.name},`,
    ``,
    p.title,
    p.body,
    p.code ? `Offer code: ${p.code}` : null,
    `Valid till: ${p.till}`,
    ``,
    `– Team ${gym.name}, ${gym.phone}`,
    p.channel === "whatsapp" ? `Reply STOP if you don't want offers.` : `Don't want offers? Reply to this email and we will stop.`,
  ]
    .filter((l) => l !== null)
    .join("\n");
