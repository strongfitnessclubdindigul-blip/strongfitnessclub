"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { audit } from "@/lib/admin/records";
import { getWa, saveWa, testConnection } from "@/lib/admin/whatsapp";

export type WaState = { error?: string; ok?: string } | undefined;
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

export async function saveWhatsapp(_: WaState, f: FormData): Promise<WaState> {
  const me = await requireRole("owner");
  const cur = await getWa();
  const phoneNumberId = str(f, "phoneNumberId").replace(/\D/g, "");
  const wabaId = str(f, "wabaId").replace(/\D/g, "");
  const token = str(f, "accessToken");
  const secret = str(f, "appSecret");
  const graphVersion = str(f, "graphVersion") || "v23.0";
  if (!/^v\d+\.\d+$/.test(graphVersion)) return { error: "Graph API version looks like v23.0" };
  const next = {
    ...cur,
    botEnabled: f.get("botEnabled") === "on",
    phoneNumberId,
    wabaId,
    displayNumber: str(f, "displayNumber").slice(0, 25),
    // Leave the box empty to keep the saved value
    accessToken: token || cur.accessToken,
    appSecret: secret || cur.appSecret,
    graphVersion,
    templates: {
      welcome: str(f, "t_welcome"),
      receipt: str(f, "t_receipt"),
      reminder: str(f, "t_reminder"),
      report: str(f, "t_report"),
      offer: str(f, "t_offer"),
      due: str(f, "t_due"),
      plan: str(f, "t_plan"),
      language: str(f, "t_language") || "en",
    },
  };
  await saveWa(next);
  await audit(me.id, "update", "settings", "whatsapp", { phoneNumberId });
  revalidatePath("/admin/settings/whatsapp");
  return { ok: next.phoneNumberId && next.accessToken ? "Saved. Now tap “Test connection”." : "Saved. Add the Phone number ID and access token to connect." };
}

export async function testWhatsapp(): Promise<WaState> {
  await requireRole("owner");
  const wa = await getWa();
  if (!wa.phoneNumberId || !wa.accessToken) return { error: "Save the Phone number ID and access token first." };
  try {
    const r = await testConnection(wa);
    await saveWa({ ...wa, displayNumber: r.displayNumber, verifiedName: r.verifiedName, lastTestAt: new Date().toISOString(), lastTestOk: true, lastTestError: null });
    revalidatePath("/admin/settings/whatsapp");
    return { ok: `Connected: ${r.verifiedName} (${r.displayNumber})${r.quality ? `, quality ${r.quality}` : ""}.` };
  } catch (e) {
    const msg = String((e as Error).message).slice(0, 300);
    await saveWa({ ...wa, lastTestAt: new Date().toISOString(), lastTestOk: false, lastTestError: msg });
    revalidatePath("/admin/settings/whatsapp");
    return { error: `Not connected: ${msg}` };
  }
}

export async function newVerifyToken(): Promise<WaState> {
  await requireRole("owner");
  const wa = await getWa();
  await saveWa({ ...wa, verifyToken: randomBytes(16).toString("hex") });
  revalidatePath("/admin/settings/whatsapp");
  return { ok: "New verify token created. Paste it into Meta again." };
}
