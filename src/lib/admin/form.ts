import type { ExtraField, PayMode } from "../db/schema";

/** Reading admin forms on the server. */
export const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
/** Trimmed, cut to `max`, empty → null. */
export const opt = (f: FormData, k: string, max = 200) => str(f, k).slice(0, max) || null;

/** Rupees typed by staff → paise. null when empty; NaN when it is not a sensible amount. */
export function money(f: FormData, k: string) {
  const v = str(f, k).replace(/[,₹\s]/g, "");
  if (!v) return null;
  const n = Math.round(Number(v) * 100);
  return Number.isFinite(n) && n >= 0 && n <= 1_000_000_000 ? n : NaN;
}

export const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
export const isMonth = (s: string) => /^20\d{2}-(0[1-9]|1[0-2])$/.test(s);

const MODES: PayMode[] = ["cash", "upi", "card", "bank"];
export const isMode = (s: string): s is PayMode => MODES.includes(s as PayMode);

const DATA_URL = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
export const isImage = (s: string, max: number) => s.length <= max && DATA_URL.test(s);

/** Label + value rows from <ExtraFields>. Rows without a value are dropped. */
export function extraFrom(f: FormData): ExtraField[] | null {
  const values = f.getAll("x_value").map((v) => String(v).trim().slice(0, 500));
  const rows = f
    .getAll("x_label")
    .slice(0, 20)
    .map((l, i) => ({ label: String(l).trim().slice(0, 60) || "Other", value: values[i] ?? "" }))
    .filter((r) => r.value);
  return rows.length ? rows : null;
}
