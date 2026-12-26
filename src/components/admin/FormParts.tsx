"use client";

import { useEffect, useRef, useState } from "react";
import type { ExtraField } from "@/lib/db/schema";
import { addDays, endDateFor } from "@/lib/admin/util";
import { Field } from "./ui";
import { inputCls } from "./styles";

/* ───────────────────────── Photo: camera or gallery, resized in the browser ───────────────────────── */

/** Takes a photo (tablet camera or file), shrinks it to 480px JPEG (~30 KB) and puts it in a hidden field. */
export function PhotoInput({
  name = "photo",
  initial,
  camera = true,
  size = 480,
  quality = 0.78,
  onChange,
  label,
}: {
  name?: string;
  initial?: string | null;
  camera?: boolean;
  size?: number;
  quality?: number;
  onChange?: (dataUrl: string) => void;
  label?: string;
}) {
  const [src, setSrc] = useState(initial ?? "");
  const [err, setErr] = useState("");

  async function onFile(file?: File) {
    if (!file) return;
    setErr("");
    try {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, size / Math.max(bmp.width, bmp.height));
      const c = document.createElement("canvas");
      c.width = Math.round(bmp.width * scale);
      c.height = Math.round(bmp.height * scale);
      c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
      const url = c.toDataURL("image/jpeg", quality);
      setSrc(url);
      onChange?.(url);
    } catch {
      setErr("Couldn't read that image. Try another photo.");
    }
  }

  return (
    <div className="flex items-center gap-4">
      <div className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-ink text-xs text-subtle">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element -- local data URL preview
          <img src={src} alt="Photo preview" className="h-full w-full object-cover" />
        ) : (
          "No photo"
        )}
      </div>
      <div className="space-y-2">
        <label className="btn btn-secondary !min-h-11 cursor-pointer text-sm">
          {src ? "Retake photo" : (label ?? "Take / upload photo")}
          <input type="file" accept="image/*" capture={camera ? (size > 600 ? "environment" : "user") : undefined} className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
        {src && (
          <button
            type="button"
            onClick={() => {
              setSrc("");
              onChange?.("");
            }}
            className="block text-sm text-subtle underline hover:text-paper">
            Remove
          </button>
        )}
        {err && <p className="text-sm text-red-300">{err}</p>}
      </div>
      <input type="hidden" name={name} value={src} />
    </div>
  );
}

/* ───────────────────────── Signature pad (finger / stylus / mouse) ───────────────────────── */

export function SignaturePad({ name = "signature" }: { name?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [value, setValue] = useState("");

  useEffect(() => {
    const c = ref.current!;
    const ratio = window.devicePixelRatio || 1;
    c.width = c.clientWidth * ratio;
    c.height = c.clientHeight * ratio;
    const ctx = c.getContext("2d")!;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#111";
  }, []);

  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  return (
    <div>
      <canvas
        ref={ref}
        aria-label="Signature box. Sign with your finger or stylus."
        className="h-40 w-full touch-none rounded-xl bg-[#f5f5f4]"
        onPointerDown={(e) => {
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            /* some browsers refuse capture for synthetic pointers; drawing still works */
          }
          drawing.current = true;
          const ctx = e.currentTarget.getContext("2d")!;
          const p = pos(e);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          const ctx = e.currentTarget.getContext("2d")!;
          const p = pos(e);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        }}
        onPointerUp={(e) => {
          drawing.current = false;
          setValue(e.currentTarget.toDataURL("image/png"));
        }}
      />
      <div className="mt-2 flex items-center justify-between text-sm">
        <span className={value ? "text-emerald-300" : "text-subtle"}>{value ? "Signed" : "Member signs above"}</span>
        <button
          type="button"
          className="text-subtle underline hover:text-paper"
          onClick={() => {
            const c = ref.current!;
            c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
            setValue("");
          }}
        >
          Clear
        </button>
      </div>
      <input type="hidden" name={name} value={value} />
    </div>
  );
}

/* ───────────────────────── Plan + payment fields ───────────────────────── */

export type PlanOption = { id: number; name: string; months: number; price: number; kind: "membership" | "pt" };

export type TrainerOption = { id: number; name: string };

/** Special price kept on the member and offered at every renewal. */
export type FixedPrice = { planId: number; price: number; note: string | null };

export const rs = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

/** Date for an unpaid balance, with quick "in 5 days" buttons. */
export function BalanceDate({ name, today, label }: { name: string; today: string; label: string }) {
  const [date, setDate] = useState("");
  return (
    <div className="sm:col-span-2">
      <Field label={label}>
        <input name={name} type="date" required min={today} value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
      </Field>
      <div className="mt-2 flex flex-wrap gap-2">
        {[5, 10, 15, 30].map((d) => {
          const v = addDays(today, d);
          return (
            <button key={d} type="button" aria-pressed={date === v} onClick={() => setDate(v)} className="min-h-10 rounded-lg border border-line px-3 text-sm text-muted hover:text-paper aria-pressed:border-brand aria-pressed:text-brand">
              {d} days
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ModeSelect({ name = "mode", value, onChange, defaultValue }: { name?: string; value?: string; onChange?: (v: string) => void; defaultValue?: string }) {
  return (
    <select name={name} value={value} defaultValue={value === undefined ? (defaultValue ?? "cash") : undefined} onChange={onChange && ((e) => onChange(e.target.value))} className={inputCls}>
      <option value="cash">Cash</option>
      <option value="upi">UPI</option>
      <option value="card">Card</option>
      <option value="bank">Bank transfer</option>
    </select>
  );
}

/**
 * Plan + payment fields. Used for the gym plan (prefix "") and for personal
 * training (prefix "pt_"), so both can be sold in the same form.
 * The price and the dates can be changed for one member, and a part payment asks
 * when the balance will be paid.
 */
export function PlanPaymentFields({
  plans,
  defaultStart,
  today = defaultStart,
  optionalPlan = false,
  prefix = "",
  trainers = [],
  planLabel = "Plan",
  fixed = null,
}: {
  plans: PlanOption[];
  defaultStart: string;
  today?: string;
  optionalPlan?: boolean;
  prefix?: string;
  trainers?: TrainerOption[];
  planLabel?: string;
  fixed?: FixedPrice | null;
}) {
  const n = (k: string) => `${prefix}${k}`;
  const pt = prefix === "pt_";
  const special = fixed && plans.some((p) => p.id === fixed.planId) ? fixed : null;
  const priceOf = (id: string) => {
    if (special && String(special.planId) === id) return String(special.price / 100);
    const p = plans.find((x) => String(x.id) === id);
    return p ? String(p.price / 100) : "";
  };
  const monthsOf = (id: string) => plans.find((x) => String(x.id) === id)?.months ?? 1;

  const first = optionalPlan ? "" : String(special?.planId ?? plans[0]?.id ?? "custom");
  const [planId, setPlanId] = useState(first);
  const [start, setStart] = useState(defaultStart);
  const [end, setEnd] = useState(endDateFor(defaultStart, monthsOf(first)));
  const [price, setPrice] = useState(priceOf(first));
  const [paid, setPaid] = useState<string | null>(null); // null = the full price
  const [mode, setMode] = useState("cash");

  const plan = plans.find((p) => String(p.id) === planId);
  const total = Number(price) || 0;
  const received = paid === null ? total : Number(paid) || 0;
  const left = Math.round((total - received) * 100) / 100;
  const normal = plan ? plan.price / 100 : null;
  const differs = normal !== null && price !== "" && total !== normal;

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label={planLabel} className="sm:col-span-2">
        <select
          name={n("planId")}
          value={planId}
          onChange={(e) => {
            const id = e.target.value;
            setPlanId(id);
            setPrice(priceOf(id));
            setEnd(endDateFor(start, monthsOf(id)));
            setPaid(null);
          }}
          className={inputCls}
        >
          {optionalPlan && <option value="">No plan now</option>}
          {plans.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} · {rs(p.price / 100)} · {p.months} month{p.months > 1 ? "s" : ""}
            </option>
          ))}
          <option value="custom">Other: type my own plan</option>
        </select>
      </Field>
      {planId && (
        <>
          {planId === "custom" && (
            <Field label="Plan name *" className="sm:col-span-2">
              <input name={n("planName")} required maxLength={60} placeholder={pt ? "e.g. PT 10 sessions" : "e.g. Student monthly"} className={inputCls} />
            </Field>
          )}
          {pt && (
            <Field label="Trainer *" className="sm:col-span-2" hint={trainers.length ? undefined : "No active trainers yet. Add one in Staff & trainers."}>
              <select name={n("trainerId")} required defaultValue="" className={inputCls}>
                <option value="" disabled>
                  Choose trainer
                </option>
                {trainers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="From">
            <input
              name={n("startDate")}
              type="date"
              required
              value={start}
              onChange={(e) => {
                setStart(e.target.value);
                if (e.target.value) setEnd(endDateFor(e.target.value, monthsOf(planId)));
              }}
              className={inputCls}
            />
          </Field>
          <Field label="To">
            <input name={n("endDate")} type="date" required min={start} value={end} onChange={(e) => setEnd(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Price for this member (₹)" hint={normal === null ? undefined : differs ? `Normal price ${rs(normal)}.` : "Change it for a special price, e.g. students."}>
            <input
              name={n("price")}
              type="number"
              min={0}
              step="0.01"
              inputMode="decimal"
              required
              value={price}
              onChange={(e) => {
                setPrice(e.target.value);
                setPaid(null);
              }}
              className={inputCls}
            />
          </Field>
          <Field label="Amount received now (₹)" hint="Type less for a part payment, 0 if paying later.">
            <input name={n("amountPaid")} type="number" min={0} max={total} step="0.01" inputMode="decimal" value={paid ?? price} onChange={(e) => setPaid(e.target.value)} className={inputCls} />
          </Field>
          {(differs || (special && String(special.planId) === planId)) && (
            <div className="space-y-3 rounded-xl border border-line p-4 sm:col-span-2">
              <Field label="Reason for the special price">
                <input name={n("priceNote")} maxLength={100} defaultValue={special?.note ?? ""} placeholder="e.g. Student, trainer, family" className={inputCls} />
              </Field>
              {!pt && (
                <label className="flex min-h-11 items-center gap-3 text-sm">
                  <input type="hidden" name={n("fixedShown")} value="1" />
                  <input type="checkbox" name={n("fixed")} defaultChecked={Boolean(special)} className="h-5 w-5 shrink-0 accent-[#ffc72c]" />
                  Use {rs(total)} every time this member renews
                </label>
              )}
            </div>
          )}
          <dl className="grid grid-cols-3 gap-2 rounded-xl bg-ink p-4 text-sm sm:col-span-2" aria-live="polite">
            <div>
              <dt className="text-subtle">Price</dt>
              <dd className="font-semibold tabular-nums">{rs(total)}</dd>
            </div>
            <div>
              <dt className="text-subtle">Received</dt>
              <dd className="font-semibold tabular-nums">{rs(received)}</dd>
            </div>
            <div>
              <dt className="text-subtle">Balance</dt>
              <dd className={`font-semibold tabular-nums ${left > 0 ? "text-red-300" : left < 0 ? "text-amber-300" : "text-emerald-300"}`}>{left < 0 ? "More than the price" : rs(left)}</dd>
            </div>
          </dl>
          {left > 0 && <BalanceDate name={n("dueDate")} today={today} label={`When will the balance of ${rs(left)} be paid? *`} />}
          {received > 0 && (
            <>
              <Field label="Paid by">
                <ModeSelect name={n("mode")} value={mode} onChange={setMode} />
              </Field>
              <Field label="Paid on">
                <input name={n("paidOn")} type="date" max={today} defaultValue={today} className={inputCls} />
              </Field>
              {mode !== "cash" && (
                <Field label="Transaction / UPI reference" className="sm:col-span-2">
                  <input name={n("reference")} className={inputCls} placeholder="Optional" />
                </Field>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

/** Pay what is pending on a plan, in full or in part, or record any other payment. */
export function BalancePaymentFields({ plans, today }: { plans: { id: number; label: string; due: number }[]; today: string }) {
  const [id, setId] = useState(String(plans[0]?.id ?? ""));
  const plan = plans.find((p) => String(p.id) === id);
  const [amount, setAmount] = useState(plan ? String(plan.due / 100) : "");
  const [mode, setMode] = useState("cash");
  const left = plan ? Math.round(plan.due - (Number(amount) || 0) * 100) / 100 : 0;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="For" className="sm:col-span-2">
        <select
          name="membershipId"
          value={id}
          onChange={(e) => {
            setId(e.target.value);
            const p = plans.find((x) => String(x.id) === e.target.value);
            setAmount(p ? String(p.due / 100) : "");
          }}
          className={inputCls}
        >
          {plans.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}: {rs(p.due / 100)} pending
            </option>
          ))}
          <option value="">Something else</option>
        </select>
      </Field>
      {!plan && (
        <Field label="What is it for? *" className="sm:col-span-2">
          <input name="description" required maxLength={200} placeholder="e.g. Locker fee" className={inputCls} />
        </Field>
      )}
      <Field label="Amount received (₹)" hint={plan ? (left > 0 ? `${rs(left)} will still be pending.` : left < 0 ? "More than the balance." : "Pays the balance in full.") : undefined}>
        <input name="amountPaid" type="number" min={1} max={plan ? plan.due / 100 : undefined} step="0.01" inputMode="decimal" required value={amount} onChange={(e) => setAmount(e.target.value)} className={inputCls} />
      </Field>
      <Field label="Paid on">
        <input name="paidOn" type="date" max={today} defaultValue={today} className={inputCls} />
      </Field>
      <Field label="Paid by">
        <ModeSelect value={mode} onChange={setMode} />
      </Field>
      <Field label="Reference">
        <input name="reference" maxLength={100} placeholder="UPI / transaction ID (optional)" className={inputCls} />
      </Field>
      {left > 0 && <BalanceDate name="nextDueDate" today={today} label={`When will the other ${rs(left)} be paid? *`} />}
    </div>
  );
}

/** Details typed by hand: a label and a value per row. Read on the server with extraFrom(). */
export function ExtraFields({ initial, hint = "e.g. Instagram, Occupation, Locker number" }: { initial?: ExtraField[] | null; hint?: string }) {
  const [rows, setRows] = useState(() => (initial ?? []).map((r, i) => ({ ...r, key: i })));
  return (
    <div>
      <p className="text-sm font-medium text-muted">More details</p>
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.key} className="grid grid-cols-[1fr_1.4fr_auto] items-end gap-2">
            <Field label="Name">
              <input name="x_label" maxLength={60} defaultValue={r.label} className={inputCls} />
            </Field>
            <Field label="Detail">
              <input name="x_value" maxLength={500} defaultValue={r.value} className={inputCls} />
            </Field>
            <button type="button" onClick={() => setRows(rows.filter((x) => x.key !== r.key))} className="min-h-12 px-2 text-sm text-subtle underline hover:text-paper">
              Remove
            </button>
          </li>
        ))}
      </ul>
      {rows.length < 20 && (
        <button type="button" onClick={() => setRows([...rows, { label: "", value: "", key: (rows.at(-1)?.key ?? -1) + 1 }])} className="mt-2 inline-flex min-h-11 items-center font-semibold text-brand hover:underline">
          + Add a field
        </button>
      )}
      <p className="text-xs text-subtle">{hint}</p>
    </div>
  );
}

/** "Add personal training" switch for the new-member form. */
export function OptionalPtFields({ plans, trainers, defaultStart }: { plans: PlanOption[]; trainers: TrainerOption[]; defaultStart: string }) {
  const [on, setOn] = useState(false);
  if (!plans.length) return <p className="text-sm text-subtle">No personal training plan is set up. Add one in Plans &amp; prices.</p>;
  return (
    <div className="space-y-4">
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" name="pt_enabled" checked={on} onChange={(e) => setOn(e.target.checked)} className="h-5 w-5 accent-[#ffc72c]" />
        <span>Add personal training with a trainer</span>
      </label>
      {on && <PlanPaymentFields prefix="pt_" plans={plans} trainers={trainers} defaultStart={defaultStart} planLabel="PT plan" />}
    </div>
  );
}

/* ───────────────────────── Body measurements ───────────────────────── */

const mFields = [
  { k: "weight", l: "Weight (kg)" },
  { k: "height", l: "Height (cm)" },
  { k: "bodyFat", l: "Body fat (%)" },
  { k: "chest", l: "Chest (cm)" },
  { k: "waist", l: "Waist (cm)" },
  { k: "hips", l: "Hips (cm)" },
  { k: "arms", l: "Arms (cm)" },
  { k: "thighs", l: "Thighs (cm)" },
  { k: "calves", l: "Calves (cm)" },
  { k: "bloodSugar", l: "Blood sugar (mg/dL)" },
  { k: "hemoglobin", l: "Haemoglobin (g/dL)" },
];

export function MeasurementFields({ defaults }: { defaults?: { weight?: number; height?: number } }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {mFields.map((f) => (
        <Field key={f.k} label={f.l}>
          <input name={`m_${f.k}`} type="number" step="0.1" min={0} inputMode="decimal" defaultValue={defaults?.[f.k as "weight" | "height"]} className={inputCls} />
        </Field>
      ))}
      <Field label="Blood pressure">
        <input name="m_bp" placeholder="120/80" inputMode="text" maxLength={7} className={inputCls} />
      </Field>
      <Field label="Fatty liver">
        <select name="m_fattyLiver" className={inputCls}>
          <option value="">Not checked</option>
          <option>No</option>
          <option>Grade 1</option>
          <option>Grade 2</option>
          <option>Grade 3</option>
        </select>
      </Field>
    </div>
  );
}

/** Collapsible form section for long forms on a tablet. */
export function Section({ title, children, defaultOpen = true }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  return (
    <details open={defaultOpen} className="group rounded-2xl border border-line bg-card">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between px-5 font-semibold [&::-webkit-details-marker]:hidden">
        {title}
        <span aria-hidden className="text-brand transition-transform group-open:rotate-45">
          +
        </span>
      </summary>
      <div className="border-t border-line p-5">{children}</div>
    </details>
  );
}
