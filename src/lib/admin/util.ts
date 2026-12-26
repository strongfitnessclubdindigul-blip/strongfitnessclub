/** Formatting and date helpers shared by admin pages (safe for client and server). */

export const TZ = "Asia/Kolkata";

/** ₹ from paise, e.g. 149900 → "₹1,499" (decimals only when needed). */
export function rupees(paise: number, opts: { decimals?: boolean } = {}) {
  const r = paise / 100;
  const decimals = opts.decimals ?? !Number.isInteger(r);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: decimals ? 2 : 0,
    maximumFractionDigits: decimals ? 2 : 0,
  }).format(r);
}

/** "2026-11-28" for a Date, in India time. */
export function isoDate(d: Date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** Midnight India time for a YYYY-MM-DD string. */
export const istStart = (iso: string) => new Date(`${iso}T00:00:00+05:30`);

export function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Membership end date: start + N months − 1 day (1 Dec + 1 month → 31 Dec). */
export function endDateFor(startIso: string, months: number) {
  const d = new Date(`${startIso}T12:00:00Z`);
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + months);
  if (d.getUTCDate() < day) d.setUTCDate(0); // 31 Jan + 1 month → 28/29 Feb
  return addDays(d.toISOString().slice(0, 10), -1);
}

export const daysBetween = (fromIso: string, toIso: string) =>
  Math.round((new Date(`${toIso}T12:00:00Z`).getTime() - new Date(`${fromIso}T12:00:00Z`).getTime()) / 86400_000);

export function fmtDate(v: string | Date | null | undefined) {
  if (!v) return "–";
  const d = typeof v === "string" ? new Date(v.length === 10 ? `${v}T12:00:00Z` : v) : v;
  return new Intl.DateTimeFormat("en-IN", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" }).format(d);
}

export function fmtDateTime(v: string | Date | null | undefined) {
  if (!v) return "–";
  return new Intl.DateTimeFormat("en-IN", { timeZone: TZ, day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(v));
}

export function fmtTime(v: string | Date | null | undefined) {
  if (!v) return "–";
  return new Intl.DateTimeFormat("en-IN", { timeZone: TZ, hour: "numeric", minute: "2-digit" }).format(new Date(v));
}

export function ageOn(dob: string | null | undefined, onIso: string) {
  if (!dob) return null;
  const [y, m, d] = dob.split("-").map(Number);
  const [ty, tm, td] = onIso.split("-").map(Number);
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
}

export type MemberStatus = "active" | "expiring" | "expired" | "none";
/** Active, expiring within 7 days, expired, or never had a plan. */
export function statusFor(endDate: string | null | undefined, todayIso: string): MemberStatus {
  if (!endDate) return "none";
  const left = daysBetween(todayIso, endDate);
  if (left < 0) return "expired";
  if (left <= 7) return "expiring";
  return "active";
}

export const statusLabel: Record<MemberStatus, string> = { active: "Active", expiring: "Expiring", expired: "Expired", none: "No plan" };
export const statusClass: Record<MemberStatus, string> = {
  active: "bg-emerald-500/15 text-emerald-300",
  expiring: "bg-amber-400/15 text-amber-300",
  expired: "bg-red-500/15 text-red-300",
  none: "bg-white/10 text-muted",
};

export const roleLabel = { owner: "Owner", staff: "Staff", trainer: "Trainer", helper: "Helper" } as const;

/** How a promised balance stands today. */
export function dueText(dueDate: string | null, todayIso: string) {
  if (!dueDate) return { text: "No date set", late: false };
  const n = daysBetween(todayIso, dueDate);
  if (n < 0) return { text: `${-n} day${n === -1 ? "" : "s"} late`, late: true };
  return { text: n === 0 ? "Due today" : `${n} day${n === 1 ? "" : "s"} left`, late: false };
}

/** "2026-12" → "Dec 2026" */
export const fmtMonth = (m: string) => new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", month: "short", year: "numeric" }).format(new Date(`${m}-15T12:00:00Z`));

export const payModeLabel = { cash: "Cash", upi: "UPI", card: "Card", bank: "Bank transfer" } as const;

/** Indian-style amount in words for receipts: 11999 → "Eleven Thousand Nine Hundred Ninety Nine". */
export function rupeesInWords(paise: number) {
  const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const two = (n: number) => (n < 20 ? ones[n] : `${tens[Math.floor(n / 10)]}${n % 10 ? ` ${ones[n % 10]}` : ""}`);
  const three = (n: number) => `${n >= 100 ? `${ones[Math.floor(n / 100)]} Hundred${n % 100 ? " " : ""}` : ""}${n % 100 ? two(n % 100) : ""}`;
  const words = (n: number): string => {
    if (n === 0) return "Zero";
    const parts: string[] = [];
    const crore = Math.floor(n / 1e7);
    const lakh = Math.floor((n % 1e7) / 1e5);
    const thousand = Math.floor((n % 1e5) / 1e3);
    const rest = n % 1e3;
    if (crore) parts.push(`${words(crore)} Crore`);
    if (lakh) parts.push(`${two(lakh)} Lakh`);
    if (thousand) parts.push(`${two(thousand)} Thousand`);
    if (rest) parts.push(three(rest));
    return parts.join(" ");
  };
  const r = Math.floor(paise / 100);
  const p = paise % 100;
  return `Rupees ${words(r)}${p ? ` and ${two(p)} Paise` : ""} Only`;
}

/** Indian mobile → 91XXXXXXXXXX for WhatsApp, or null if invalid. */
export function waNumber(phone: string | null | undefined) {
  const d = (phone ?? "").replace(/\D/g, "").replace(/^0+/, "");
  if (/^[6-9]\d{9}$/.test(d)) return `91${d}`;
  if (/^91[6-9]\d{9}$/.test(d)) return d;
  return null;
}
