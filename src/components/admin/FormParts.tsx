"use client";

import { useEffect, useRef, useState } from "react";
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
          <img src={src} alt="Member photo preview" className="h-full w-full object-cover" />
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

/**
 * Plan + payment fields. Used for the gym plan (prefix "") and for personal
 * training (prefix "pt_"), so both can be sold in the same form.
 * When the chosen plan is PT, a trainer must be picked.
 */
export function PlanPaymentFields({
  plans,
  defaultStart,
  ptStart,
  optionalPlan = false,
  prefix = "",
  trainers = [],
  planLabel = "Plan",
}: {
  plans: PlanOption[];
  defaultStart: string;
  /** PT usually starts now, even if the gym plan runs longer */
  ptStart?: string;
  optionalPlan?: boolean;
  prefix?: string;
  trainers?: TrainerOption[];
  planLabel?: string;
}) {
  const n = (k: string) => `${prefix}${k}`;
  const [planId, setPlanId] = useState<string>(optionalPlan ? "" : String(plans[0]?.id ?? ""));
  const [discount, setDiscount] = useState("");
  const plan = plans.find((p) => String(p.id) === planId);
  const due = plan ? Math.max(0, plan.price / 100 - (Number(discount) || 0)) : 0;
  const [paid, setPaid] = useState<string | null>(null);
  const [mode, setMode] = useState("cash");

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label={planLabel} className="sm:col-span-2">
        <select
          name={n("planId")}
          value={planId}
          onChange={(e) => {
            setPlanId(e.target.value);
            setPaid(null);
          }}
          className={inputCls}
        >
          {optionalPlan && <option value="">No plan now</option>}
          {plans.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} · ₹{(p.price / 100).toLocaleString("en-IN")} · {p.months} month{p.months > 1 ? "s" : ""}
            </option>
          ))}
        </select>
      </Field>
      {plan && (
        <>
          {plan.kind === "pt" && (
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
          <Field label="Start date">
            <input key={plan.kind} name={n("startDate")} type="date" defaultValue={plan.kind === "pt" ? (ptStart ?? defaultStart) : defaultStart} className={inputCls} />
          </Field>
          <Field label="Discount (₹)" hint="Leave empty for full price.">
            <input
              name={n("discount")}
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              value={discount}
              onChange={(e) => {
                setDiscount(e.target.value);
                setPaid(null);
              }}
              className={inputCls}
            />
          </Field>
          <Field label="Amount received now (₹)" hint={`Total ₹${due.toLocaleString("en-IN")}. Enter 0 if paying later.`}>
            <input name={n("amountPaid")} type="number" min={0} step={1} inputMode="numeric" value={paid ?? String(due)} onChange={(e) => setPaid(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Paid by">
            <select name={n("mode")} value={mode} onChange={(e) => setMode(e.target.value)} className={inputCls}>
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
              <option value="card">Card</option>
              <option value="bank">Bank transfer</option>
            </select>
          </Field>
          {mode !== "cash" && (
            <Field label="Transaction / UPI reference" className="sm:col-span-2">
              <input name={n("reference")} className={inputCls} placeholder="Optional" />
            </Field>
          )}
        </>
      )}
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
