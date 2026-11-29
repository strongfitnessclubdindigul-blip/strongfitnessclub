"use client";

import { AnimatePresence, animate, motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";

/** Number that tweens smoothly from its previous value whenever it changes. */
export function AnimatedNumber({
  value,
  decimals = 0,
  prefix = "",
  suffix = "",
  className,
}: {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(value);
  const from = useRef(value);

  useEffect(() => {
    if (reduce) return;
    const controls = animate(from.current, value, {
      duration: 0.6,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => {
        from.current = v;
        setShown(v);
      },
    });
    return () => controls.stop();
  }, [value, reduce]);

  const v = reduce ? value : shown;
  const safe = Number.isFinite(v) ? v : 0;
  return (
    <span className={`tabular-nums ${className ?? ""}`}>
      {prefix}
      {safe.toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}
      {suffix}
    </span>
  );
}

/** Stepper + slider input. Typing, tapping ± or dragging all work. */
export function NumberField({
  label,
  value,
  onChange,
  unit,
  min,
  max,
  step = 1,
  hint,
  scale = false,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  unit?: string;
  min: number;
  max: number;
  step?: number;
  hint?: string;
  /** Show min · current · max labels under the slider. */
  scale?: boolean;
}) {
  const id = useId();
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v / step) * step));
  const pct = ((value - min) / (max - min)) * 100;
  const [text, setText] = useState(String(value));
  const [focused, setFocused] = useState(false);
  const shown = focused ? text : String(value);

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-[0.95rem] font-medium text-muted">
          {label}
        </label>
        {hint && <span className="text-xs text-subtle">{hint}</span>}
      </div>
      <div className="mt-2 flex items-center gap-2">
        <button
          type="button"
          aria-label={`Decrease ${label}`}
          onClick={() => onChange(clamp(value - step))}
          className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-line bg-ink text-xl text-muted transition hover:border-white/25 hover:text-paper active:scale-95"
        >
          −
        </button>
        <div className="relative flex-1">
          <input
            id={id}
            type="number"
            inputMode="decimal"
            value={shown}
            min={min}
            max={max}
            step={step}
            onFocus={() => {
              setText(String(value));
              setFocused(true);
            }}
            onBlur={() => {
              setFocused(false);
              const n = Number(text);
              if (Number.isFinite(n) && text !== "") onChange(clamp(n));
            }}
            onChange={(e) => {
              setText(e.target.value);
              const n = Number(e.target.value);
              if (e.target.value !== "" && Number.isFinite(n) && n >= min && n <= max) onChange(n);
            }}
            className="h-12 w-full rounded-2xl border border-line bg-ink px-4 pr-14 text-center text-lg font-semibold text-paper outline-none transition focus:border-brand [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
          {unit && <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-sm text-subtle">{unit}</span>}
        </div>
        <button
          type="button"
          aria-label={`Increase ${label}`}
          onClick={() => onChange(clamp(value + step))}
          className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-line bg-ink text-xl text-muted transition hover:border-white/25 hover:text-paper active:scale-95"
        >
          +
        </button>
      </div>
      <input
        type="range"
        aria-hidden
        tabIndex={-1}
        min={min}
        max={max}
        step={step}
        value={Math.min(max, Math.max(min, value))}
        onChange={(e) => onChange(Number(e.target.value))}
        className="range-touch mt-1"
        style={{ "--pct": `${pct}%` } as React.CSSProperties}
      />
      {scale && (
        <div className="relative mt-1.5 h-4 text-xs text-subtle" aria-hidden>
          <span className="absolute left-0">{min}</span>
          <span
            className="absolute -translate-x-1/2 font-semibold text-brand transition-[left] duration-150"
            style={{ left: `${Math.min(92, Math.max(8, pct))}%` }}
          >
            {value}
          </span>
          <span className="absolute right-0">{max}</span>
        </div>
      )}
    </div>
  );
}

/** Pill toggle with a sliding highlight. */
export function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label?: string;
  value: T;
  onChange: (v: T) => void;
  options: readonly { value: T; label: string }[];
}) {
  const id = useId();
  return (
    <div>
      {label && <p className="text-[0.95rem] font-medium text-muted">{label}</p>}
      <div role="radiogroup" aria-label={label} className="mt-2 flex flex-wrap gap-1 rounded-2xl border border-line bg-ink p-1">
        {options.map((o) => {
          const on = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(o.value)}
              className={`relative flex-1 rounded-xl px-3 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors ${on ? "text-ink" : "text-muted hover:text-paper"}`}
            >
              {on && (
                <motion.span
                  layoutId={`seg-${id}`}
                  className="absolute inset-0 rounded-xl bg-brand"
                  transition={{ type: "spring", stiffness: 500, damping: 38 }}
                />
              )}
              <span className="relative">{o.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Horizontal bar that grows to its value. */
export function Bar({ pct, color = "#ffc72c", className = "h-2" }: { pct: number; color?: string; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-full bg-white/10 ${className}`}>
      <motion.div
        className="h-full rounded-full"
        style={{ background: color }}
        initial={false}
        animate={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
        transition={{ type: "spring", stiffness: 120, damping: 20 }}
      />
    </div>
  );
}

/** Semicircle gauge 0–100 with an animated arc. */
export function Gauge({ pct, children, color = "#ffc72c" }: { pct: number; children?: React.ReactNode; color?: string }) {
  const p = Math.max(0, Math.min(100, pct)) / 100;
  return (
    <div className="relative mx-auto aspect-[2/1] w-full max-w-[320px]">
      <svg viewBox="0 0 200 100" className="absolute inset-0 h-full w-full overflow-visible">
        <path d="M 12 100 A 88 88 0 0 1 188 100" fill="none" stroke="rgb(255 255 255 / 0.08)" strokeWidth="14" strokeLinecap="round" />
        <motion.path
          d="M 12 100 A 88 88 0 0 1 188 100"
          fill="none"
          stroke={color}
          strokeWidth="14"
          strokeLinecap="round"
          initial={false}
          animate={{ pathLength: Math.max(0.001, p) }}
          transition={{ type: "spring", stiffness: 90, damping: 18 }}
        />
      </svg>
      <div className="absolute inset-x-0 bottom-0 text-center">{children}</div>
    </div>
  );
}

/** Small labelled stat tile. */
export function Stat({ label, children, sub, accent = false }: { label: string; children: React.ReactNode; sub?: string; accent?: boolean }) {
  return (
    <div className={`rounded-2xl p-4 ${accent ? "bg-brand text-ink" : "bg-white/[0.04]"}`}>
      <p className={`text-xs font-medium ${accent ? "text-ink/70" : "text-subtle"}`}>{label}</p>
      <p className="mt-1 text-2xl font-bold">{children}</p>
      {sub && <p className={`text-xs ${accent ? "text-ink/70" : "text-subtle"}`}>{sub}</p>}
    </div>
  );
}

/** Two-column calculator layout: inputs card on the left, results on the right. */
export function CalcLayout({ inputs, results }: { inputs: React.ReactNode; results: React.ReactNode }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 md:items-start lg:grid-cols-[0.9fr_1.1fr]">
      <div className="card min-w-0 space-y-7 p-5 sm:p-6 lg:p-8">{inputs}</div>
      <div className="card min-w-0 p-5 sm:p-6 lg:p-8" aria-live="polite">
        {results}
      </div>
    </div>
  );
}

/**
 * Round dial with 72 ticks around the rim; ticks light up in yellow up to `pct`.
 * Major ticks every 6. The centre holds the headline number.
 */
export function TickDial({ pct, children }: { pct: number; children: React.ReactNode }) {
  const p = Math.max(0, Math.min(1, pct));
  const N = 72;
  const lit = Math.round(p * N);
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[340px]">
      <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full" aria-hidden>
        <circle cx="100" cy="100" r="96" fill="none" stroke="rgb(255 255 255 / 0.08)" strokeWidth="6" />
        <circle cx="100" cy="100" r="78" fill="rgb(255 255 255 / 0.02)" />
        {Array.from({ length: N }, (_, i) => {
          const a = (i / N) * Math.PI * 2 - Math.PI / 2;
          const major = i % 6 === 0;
          const r1 = major ? 80 : 83;
          const r2 = 90;
          const on = i < lit;
          // Round so server and browser trig results serialise identically (no hydration mismatch)
          const r = (v: number) => Math.round(v * 100) / 100;
          return (
            <line
              key={i}
              x1={r(100 + r1 * Math.cos(a))}
              y1={r(100 + r1 * Math.sin(a))}
              x2={r(100 + r2 * Math.cos(a))}
              y2={r(100 + r2 * Math.sin(a))}
              stroke={on ? "#ffc72c" : "rgb(255 255 255 / 0.16)"}
              strokeWidth={on ? 3 : major ? 1.6 : 1}
              strokeLinecap="round"
              style={{ transition: `stroke 300ms ${on ? i * 6 : 0}ms, stroke-width 300ms` }}
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

/** Accessible dropdown with an icon, title and hint per option. */
export function RichSelect<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: readonly { value: T; label: string; hint: string; icon?: React.ReactNode }[];
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  const current = options.find((o) => o.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <p id={`${id}-l`} className="text-[0.95rem] font-medium text-muted">
        {label}
      </p>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={`${id}-l`}
        onClick={() => setOpen((v) => !v)}
        className="mt-2 flex w-full items-center gap-3 rounded-2xl border border-line bg-ink px-4 py-3 text-left transition hover:border-white/25"
      >
        {current.icon && <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">{current.icon}</span>}
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{current.label}</span>
          <span className="block truncate text-sm text-subtle">{current.hint}</span>
        </span>
        <svg viewBox="0 0 24 24" className={`h-5 w-5 shrink-0 text-subtle transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <AnimatePresence>
        {open && (
          <motion.ul
            role="listbox"
            aria-labelledby={`${id}-l`}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            className="absolute z-20 mt-2 w-full overflow-hidden rounded-2xl border border-white/10 bg-[#111] p-1.5 shadow-2xl"
          >
            {options.map((o) => {
              const on = o.value === value;
              return (
                <li key={o.value} role="option" aria-selected={on}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(o.value);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${on ? "bg-brand-soft" : "hover:bg-white/5"}`}
                  >
                    {o.icon && <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${on ? "bg-brand text-ink" : "bg-white/5 text-muted"}`}>{o.icon}</span>}
                    <span>
                      <span className={`block font-semibold ${on ? "text-brand" : ""}`}>{o.label}</span>
                      <span className="block text-sm text-subtle">{o.hint}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
