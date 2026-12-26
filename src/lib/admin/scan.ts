import "server-only";

/**
 * Reads a photographed paper admission form / register entry (front + back) and
 * returns the fields it can find. Uses Groq (free tier) when
 * GROQ_API_KEY is set. Staff always check the result before saving.
 */
export type ScannedFields = Partial<{
  name: string;
  gender: "male" | "female" | "other";
  dob: string;
  age: number;
  phone: string;
  email: string;
  address: string;
  emergencyName: string;
  emergencyPhone: string;
  bloodGroup: string;
  healthNotes: string;
  batch: "Morning" | "Evening";
  joinDate: string;
  planName: string;
  amountPaid: number;
  paymentMode: "cash" | "upi" | "card" | "bank";
  weight: number;
  height: number;
  notes: string;
}>;

export const scanConfigured = () => Boolean(process.env.GROQ_API_KEY);

const PROMPT = `You are reading photos of a handwritten or printed gym admission form / register entry from an Indian gym (Strong Fitness Club, Dindigul). There may be a front and a back photo of the same person's record.
Extract the member's details and return ONLY a JSON object with these keys (omit a key or use null when it is not written or you can't read it; never guess):
name, gender ("male" | "female" | "other"), dob (YYYY-MM-DD), age (number, only if DOB is missing), phone (10-digit Indian mobile, digits only), email,
address, emergencyName, emergencyPhone (digits only), bloodGroup (like "B+"), healthNotes (diseases, injuries, medicines; short English),
batch ("Morning" | "Evening"), joinDate (YYYY-MM-DD, the admission / joining date), planName (e.g. Monthly, Quarterly, Half-Yearly, Annual, Personal Training),
amountPaid (number in rupees), paymentMode ("cash" | "upi" | "card" | "bank"), weight (kg), height (cm), notes (anything else useful, short).
Dates on Indian forms are written day/month/year. Write Tamil words in English letters. Return JSON only.`;

export async function scanPaperForm(images: string[]): Promise<ScannedFields> {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error("Form reading isn't set up yet. Add a free GROQ_API_KEY, or type the details from the photos.");
  const photos = images.filter((img) => /^data:image\/(?:jpeg|png|webp);base64,/.test(img));
  if (!photos.length) throw new Error("Add at least one photo.");

  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      // A "preview" model at Groq: if they replace it, set GROQ_MODEL to the new one from console.groq.com/docs/vision
      model: process.env.GROQ_MODEL || "qwen/qwen3.8-27b",
      messages: [{ role: "user", content: [{ type: "text", text: PROMPT }, ...photos.map((url) => ({ type: "image_url", image_url: { url } }))] }],
      temperature: 0,
      reasoning_effort: "none",
      max_completion_tokens: 1200,
      response_format: { type: "json_object" },
    }),
    signal: AbortSignal.timeout(45_000),
  }).catch(() => null);
  if (!res) throw new Error("Couldn't reach Groq. Try again, or type the details from the photos.");
  const data = (await res.json().catch(() => ({}))) as { choices?: { message?: { content?: string | null } }[]; error?: { message?: string; code?: string } };
  if (res.status === 401) throw new Error("Groq did not accept the API key. Check GROQ_API_KEY.");
  if (res.status === 429) throw new Error("The free limit is reached for now. Wait a minute and try again, or type the details.");
  if (!res.ok && data.error?.code !== "json_validate_failed") throw new Error(`Couldn't read the form: ${data.error?.message ?? res.status}`);
  const text = data.choices?.[0]?.message?.content ?? "";
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(text.replace(/^```(?:json)?|```$/g, "").trim());
  } catch {
    throw new Error("The photo couldn't be read clearly. Try a sharper, well-lit photo, or type the details.");
  }
  return clean(raw);
}

/** Keep only well-formed values so nothing odd lands in the form. */
function clean(r: Record<string, unknown>): ScannedFields {
  const s = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 300) : undefined);
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() && Number.isFinite(Number(v)) ? Number(v) : undefined);
  const date = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);
  const digits = (v: unknown) => {
    const d = typeof v === "string" || typeof v === "number" ? String(v).replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "") : "";
    return /^\d{10}$/.test(d) ? d : undefined;
  };
  const oneOf = <T extends string>(v: unknown, list: readonly T[]) => (typeof v === "string" ? list.find((x) => x.toLowerCase() === v.trim().toLowerCase()) : undefined);
  const out: ScannedFields = {
    name: s(r.name),
    gender: oneOf(r.gender, ["male", "female", "other"] as const),
    dob: date(r.dob),
    age: n(r.age),
    phone: digits(r.phone),
    email: s(r.email)?.toLowerCase(),
    address: s(r.address),
    emergencyName: s(r.emergencyName),
    emergencyPhone: digits(r.emergencyPhone),
    bloodGroup: oneOf(r.bloodGroup, ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const),
    healthNotes: s(r.healthNotes),
    batch: oneOf(r.batch, ["Morning", "Evening"] as const),
    joinDate: date(r.joinDate),
    planName: s(r.planName),
    amountPaid: n(r.amountPaid),
    paymentMode: oneOf(r.paymentMode, ["cash", "upi", "card", "bank"] as const),
    weight: n(r.weight),
    height: n(r.height),
    notes: s(r.notes),
  };
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined)) as ScannedFields;
}
