import "server-only";
import { eq } from "drizzle-orm";
import { gym } from "@/data/gym";
import { getDb, schema } from "../db";

/** Everything the owner can change in Admin → Settings. Stored as one JSON row. */
export type BusinessSettings = {
  legalName: string;
  address: string;
  phone: string;
  email: string;
  gstMode: "none" | "regular" | "composition";
  gstin: string;
  sacCode: string;
  pricesIncludeGst: boolean;
  invoicePrefix: string;
  upiId: string;
  upiName: string;
  bankName: string;
  bankAccount: string;
  bankIfsc: string;
  bankBranch: string;
  paymentQr: string; // uploaded QR image (data URL)
  reminderDays: number[]; // days before expiry (negative = after)
  notify: {
    welcomeEmail: boolean;
    welcomeWhatsapp: boolean;
    receiptEmail: boolean;
    receiptWhatsapp: boolean;
    measurementWhatsapp: boolean;
    reminders: boolean;
  };
};

export const defaultSettings: BusinessSettings = {
  legalName: gym.name,
  address: `${gym.address.line1}, ${gym.address.line2}, ${gym.address.city}, ${gym.address.state} – ${gym.address.pincode}`,
  phone: gym.phone,
  email: gym.email,
  gstMode: "none",
  gstin: "",
  sacCode: "999723",
  pricesIncludeGst: true,
  invoicePrefix: "SFC",
  upiId: "",
  upiName: gym.name,
  bankName: "",
  bankAccount: "",
  bankIfsc: "",
  bankBranch: "",
  paymentQr: "",
  reminderDays: [7, 3, 1, 0, -3],
  notify: {
    welcomeEmail: true,
    welcomeWhatsapp: true,
    receiptEmail: true,
    receiptWhatsapp: true,
    measurementWhatsapp: true,
    reminders: true,
  },
};

export async function getSettings(): Promise<BusinessSettings> {
  const db = await getDb();
  const row = (await db.select().from(schema.settings).where(eq(schema.settings.key, "business")).limit(1))[0];
  const saved = (row?.value ?? {}) as Partial<BusinessSettings>;
  return { ...defaultSettings, ...saved, notify: { ...defaultSettings.notify, ...(saved.notify ?? {}) } };
}

export async function saveSettings(value: BusinessSettings) {
  const db = await getDb();
  await db
    .insert(schema.settings)
    .values({ key: "business", value })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value } });
}
