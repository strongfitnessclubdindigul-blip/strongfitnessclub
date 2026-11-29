"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import {
  kgPlates,
  levels,
  lifts,
  oneRepMax,
  oneRepMaxRange,
  ormFormulas,
  platesPerSide,
  repMax,
  roundLoad,
  strengthLevel,
  type Lift,
  type OrmFormula,
  type Sex,
} from "@/lib/calc/strength";
import { AnimatedNumber, Bar, CalcLayout, Gauge, NumberField, Segmented, Stat } from "./ui";

const sexOptions = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
] as const;

const levelColors = ["#a3a3a3", "#60a5fa", "#4ade80", "#ffc72c", "#f97316"];

// ── One Rep Max ─────────────────────────────────────────
const zones = [
  { name: "Warm-up", from: 0.5, to: 0.6, note: "15+ reps" },
  { name: "Hypertrophy", from: 0.65, to: 0.75, note: "8–12 reps" },
  { name: "Strength", from: 0.8, to: 0.9, note: "3–6 reps" },
  { name: "Peak", from: 0.95, to: 1, note: "1–2 reps" },
];

export function OneRepMaxCalc() {
  const [weight, setWeight] = useState(80);
  const [reps, setReps] = useState(6);
  const [formula, setFormula] = useState<OrmFormula>("epley");
  const orm = oneRepMax(weight, reps, formula);
  const range = oneRepMaxRange(weight, reps);

  return (
    <CalcLayout
      inputs={
        <>
          <NumberField label="Weight lifted" unit="kg" value={weight} onChange={setWeight} min={5} max={400} step={2.5} />
          <NumberField label="Reps performed" unit="reps" value={reps} onChange={setReps} min={1} max={20} hint="Best accuracy under 10" />
          <Segmented
            label="Formula"
            value={formula}
            onChange={setFormula}
            options={(Object.keys(ormFormulas) as OrmFormula[]).map((k) => ({ value: k, label: ormFormulas[k].label }))}
          />
        </>
      }
      results={
        <>
          <p className="text-sm text-subtle">Estimated one-rep max</p>
          <p className="mt-1 font-display text-7xl">
            <AnimatedNumber value={orm} decimals={1} />
            <span className="ml-2 text-2xl text-subtle">kg</span>
          </p>
          <p className="mt-2 text-sm text-muted">
            Range across formulas: {range.min.toFixed(1)} – {range.max.toFixed(1)} kg
          </p>

          <div className="mt-8 grid gap-2 sm:grid-cols-2">
            {zones.map((z) => (
              <div key={z.name} className="rounded-2xl bg-white/[0.04] p-4">
                <div className="flex items-baseline justify-between">
                  <p className="font-semibold">{z.name}</p>
                  <p className="text-xs text-subtle">{z.note}</p>
                </div>
                <p className="mt-1 text-lg text-brand">
                  {roundLoad(orm * z.from)} – {roundLoad(orm * z.to)} kg
                </p>
              </div>
            ))}
          </div>

          <p className="mt-8 text-sm font-medium text-muted">Rep max chart</p>
          <div className="mt-3 space-y-2">
            {[1, 2, 3, 5, 8, 10, 12].map((r) => {
              const w = repMax(orm, r);
              return (
                <div key={r} className="grid grid-cols-[3.5rem_1fr_5rem] items-center gap-3 text-sm">
                  <span className="text-subtle">{r} rep{r > 1 ? "s" : ""}</span>
                  <Bar pct={(w / orm) * 100} />
                  <span className="text-right font-semibold">{roundLoad(w)} kg</span>
                </div>
              );
            })}
          </div>
          <p className="mt-6 text-xs text-subtle">Estimates only. Always use a spotter for heavy attempts.</p>
        </>
      }
    />
  );
}

// ── Strength Level (and Bench Press) ────────────────────
function LevelResult({ lift, sex, bw, orm }: { lift: Lift; sex: Sex; bw: number; orm: number }) {
  const r = strengthLevel(lift, sex, bw, orm);
  const idx = levels.indexOf(r.level);
  return (
    <>
      <Gauge pct={r.score} color={levelColors[idx]}>
        <p className="text-sm text-subtle">Your level</p>
        <AnimatePresence mode="wait">
          <motion.p
            key={r.level}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="font-display text-4xl"
            style={{ color: levelColors[idx] }}
          >
            {r.level}
          </motion.p>
        </AnimatePresence>
      </Gauge>

      <div className="mt-6 grid grid-cols-3 gap-2">
        <Stat label="Your 1RM">{orm.toFixed(1)} kg</Stat>
        <Stat label="× Bodyweight">
          <AnimatedNumber value={r.ratio} decimals={2} />
        </Stat>
        <Stat label="Score">
          <AnimatedNumber value={r.score} />
          /100
        </Stat>
      </div>

      {r.next && (
        <p className="mt-5 rounded-2xl bg-brand-soft px-4 py-3 text-sm text-brand">
          Lift <strong>{roundLoad(r.next.kg)} kg</strong> to reach {r.next.level} (+{Math.max(0, roundLoad(r.next.kg - orm))} kg)
        </p>
      )}

      <p className="mt-7 text-sm font-medium text-muted">
        {lifts[lift].label} standards at {bw} kg
      </p>
      <ul className="mt-3 space-y-1.5">
        {r.standards.map((s, i) => (
          <li
            key={s.level}
            className={`flex items-center justify-between rounded-xl px-4 py-2.5 text-sm transition ${i === idx ? "bg-white/10 font-semibold" : "text-muted"}`}
          >
            <span className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full" style={{ background: levelColors[i] }} />
              {s.level}
            </span>
            <span>{roundLoad(s.kg)} kg</span>
          </li>
        ))}
      </ul>
      <p className="mt-5 text-xs text-subtle">Standards are Strong Fitness Club estimates based on bodyweight ratios.</p>
    </>
  );
}

export function StrengthLevelCalc({ fixedLift }: { fixedLift?: Lift }) {
  const [lift, setLift] = useState<Lift>(fixedLift ?? "squat");
  const [sex, setSex] = useState<Sex>("male");
  const [bw, setBw] = useState(70);
  const [weight, setWeight] = useState(fixedLift === "bench" ? 60 : 80);
  const [reps, setReps] = useState(5);
  const orm = oneRepMax(weight, reps);

  return (
    <CalcLayout
      inputs={
        <>
          {!fixedLift && (
            <Segmented
              label="Exercise"
              value={lift}
              onChange={setLift}
              options={(Object.keys(lifts) as Lift[]).map((k) => ({ value: k, label: lifts[k].label }))}
            />
          )}
          <Segmented label="Gender" value={sex} onChange={setSex} options={sexOptions} />
          <NumberField label="Bodyweight" unit="kg" value={bw} onChange={setBw} min={35} max={180} step={0.5} />
          <NumberField label="Weight lifted" unit="kg" value={weight} onChange={setWeight} min={2.5} max={400} step={2.5} />
          <NumberField label="Reps" unit="reps" value={reps} onChange={setReps} min={1} max={15} />
        </>
      }
      results={<LevelResult lift={lift} sex={sex} bw={bw} orm={orm} />}
    />
  );
}

// ── Strength Symmetry ───────────────────────────────────
export function StrengthSymmetryCalc() {
  const [sex, setSex] = useState<Sex>("male");
  const [bw, setBw] = useState(70);
  const [orms, setOrms] = useState<Record<Lift, number>>({ squat: 100, bench: 70, deadlift: 130, ohp: 45, row: 60 });
  const keys = Object.keys(lifts) as Lift[];
  const results = keys.map((k) => ({ k, ...strengthLevel(k, sex, bw, orms[k]) }));
  const avg = results.reduce((s, r) => s + r.score, 0) / results.length;
  const strongest = [...results].sort((a, b) => b.score - a.score)[0];
  const weakest = [...results].sort((a, b) => a.score - b.score)[0];

  return (
    <CalcLayout
      inputs={
        <>
          <Segmented label="Gender" value={sex} onChange={setSex} options={sexOptions} />
          <NumberField label="Bodyweight" unit="kg" value={bw} onChange={setBw} min={35} max={180} step={0.5} />
          {keys.map((k) => (
            <NumberField
              key={k}
              label={`${lifts[k].label} 1RM`}
              unit="kg"
              value={orms[k]}
              onChange={(v) => setOrms((o) => ({ ...o, [k]: v }))}
              min={0}
              max={400}
              step={2.5}
            />
          ))}
        </>
      }
      results={
        <>
          <p className="text-sm text-subtle">Overall strength score</p>
          <p className="font-display text-7xl">
            <AnimatedNumber value={avg} />
            <span className="text-2xl text-subtle">/100</span>
          </p>
          <div className="mt-8 space-y-4">
            {results.map((r) => (
              <div key={r.k}>
                <div className="flex justify-between text-sm">
                  <span className="font-semibold">{lifts[r.k].label}</span>
                  <span className="text-muted">
                    {r.level} · {Math.round(r.score)}
                  </span>
                </div>
                <Bar className="mt-2 h-3" pct={r.score} color={levelColors[levels.indexOf(r.level)]} />
              </div>
            ))}
          </div>
          <div className="mt-8 grid grid-cols-2 gap-2">
            <Stat label="Strongest" accent>
              {lifts[strongest.k].label}
            </Stat>
            <Stat label="Work on" sub={`${Math.round(avg - weakest.score)} pts below average`}>
              {lifts[weakest.k].label}
            </Stat>
          </div>
        </>
      }
    />
  );
}

// ── Plate Calculator ────────────────────────────────────
const bars = [
  { value: "20", label: "20 kg Olympic" },
  { value: "15", label: "15 kg Women's" },
  { value: "10", label: "10 kg Technique" },
] as const;

function BarbellVisual({ plates }: { plates: number[] }) {
  const W = 600;
  const H = 180;
  const cy = H / 2;
  const sleeveStart = 205;
  const plateW = (kg: number) => (kg >= 10 ? 22 : kg >= 5 ? 16 : 12);
  const plateH = (kg: number) => (kgPlates.find((p) => p.kg === kg)?.h ?? 0.5) * 160;
  const color = (kg: number) => kgPlates.find((p) => p.kg === kg)?.color ?? "#999";

  // Offset of plate i from the collar = sum of the widths of the plates before it
  const offsets = plates.map((_, i) => plates.slice(0, i).reduce((s, kg) => s + plateW(kg) + 2, 0));
  const right = plates.map((kg, i) => ({ kg, x: W - sleeveStart + offsets[i] }));
  const left = plates.map((kg, i) => ({ kg, x: sleeveStart - offsets[i] - plateW(kg) }));

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Each side: ${plates.join(", ") || "no"} kg plates`}>
      <rect x="10" y={cy - 4} width={W - 20} height="8" rx="4" fill="#bdbdbd" />
      <rect x="20" y={cy - 9} width={sleeveStart - 20} height="18" rx="4" fill="#d4d4d4" />
      <rect x={W - sleeveStart} y={cy - 9} width={sleeveStart - 20} height="18" rx="4" fill="#d4d4d4" />
      <rect x={sleeveStart - 2} y={cy - 18} width="8" height="36" rx="2" fill="#e5e5e5" />
      <rect x={W - sleeveStart - 6} y={cy - 18} width="8" height="36" rx="2" fill="#e5e5e5" />
      <AnimatePresence>
        {right.map((p, i) => (
          <motion.rect
            key={`r${i}-${p.kg}`}
            initial={{ x: 140, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 140, opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 22, delay: i * 0.05 }}
            x={p.x}
            y={cy - plateH(p.kg) / 2}
            width={plateW(p.kg)}
            height={plateH(p.kg)}
            rx="4"
            fill={color(p.kg)}
            stroke="#0a0a0a"
          />
        ))}
        {left.map((p, i) => (
          <motion.rect
            key={`l${i}-${p.kg}`}
            initial={{ x: -140, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -140, opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 22, delay: i * 0.05 }}
            x={p.x}
            y={cy - plateH(p.kg) / 2}
            width={plateW(p.kg)}
            height={plateH(p.kg)}
            rx="4"
            fill={color(p.kg)}
            stroke="#0a0a0a"
          />
        ))}
      </AnimatePresence>
    </svg>
  );
}

export function PlateCalc() {
  const [target, setTarget] = useState(100);
  const [bar, setBar] = useState<"20" | "15" | "10">("20");
  const [collars, setCollars] = useState<"none" | "2.5">("none");
  const [available, setAvailable] = useState<number[]>(kgPlates.map((p) => p.kg));
  const res = platesPerSide(target, Number(bar), collars === "2.5" ? 2.5 : 0, available);
  const counts = res.plates.reduce<Record<string, number>>((m, p) => ({ ...m, [p]: (m[p] ?? 0) + 1 }), {});

  return (
    <CalcLayout
      inputs={
        <>
          <NumberField label="Target weight" unit="kg" value={target} onChange={setTarget} min={10} max={400} step={2.5} />
          <Segmented label="Barbell" value={bar} onChange={setBar} options={bars} />
          <Segmented
            label="Collars"
            value={collars}
            onChange={setCollars}
            options={[
              { value: "none", label: "No collars" },
              { value: "2.5", label: "2.5 kg pair" },
            ]}
          />
          <div>
            <p className="text-[0.95rem] font-medium text-muted">Plates available in your gym</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {kgPlates.map((p) => {
                const on = available.includes(p.kg);
                return (
                  <button
                    key={p.kg}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setAvailable((a) => (on ? a.filter((x) => x !== p.kg) : [...a, p.kg]))}
                    className={`flex items-center gap-2 rounded-md border px-3.5 py-2 text-sm font-semibold transition ${
                      on ? "border-white/25 bg-white/10 text-paper" : "border-line text-subtle line-through"
                    }`}
                  >
                    <span className="h-3 w-3 rounded-full" style={{ background: p.color }} />
                    {p.kg} kg
                  </button>
                );
              })}
            </div>
          </div>
        </>
      }
      results={
        <>
          <BarbellVisual plates={res.plates} />
          <div className="mt-6 grid grid-cols-2 gap-2">
            <Stat label="Loaded" accent>
              <AnimatedNumber value={res.loaded} decimals={res.loaded % 1 ? 2 : 0} /> kg
            </Stat>
            <Stat label="Per side">
              <AnimatedNumber value={res.plates.reduce((s, p) => s + p, 0)} decimals={2} /> kg
            </Stat>
          </div>
          {res.remainder !== 0 && (
            <p className="mt-4 rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-300">
              {res.remainder > 0
                ? `Can't make exactly ${target} kg with these plates. Closest: ${res.loaded} kg.`
                : `${target} kg is lighter than the empty bar${collars === "2.5" ? " + collars" : ""}.`}
            </p>
          )}
          <p className="mt-7 text-sm font-medium text-muted">Load on each side</p>
          <ul className="mt-3 space-y-2">
            {Object.entries(counts)
              .sort((a, b) => Number(b[0]) - Number(a[0]))
              .map(([kg, n]) => (
                <li key={kg} className="flex items-center justify-between rounded-xl bg-white/[0.04] px-4 py-3">
                  <span className="flex items-center gap-3">
                    <span className="h-4 w-4 rounded-full" style={{ background: kgPlates.find((p) => p.kg === Number(kg))?.color }} />
                    {kg} kg plate
                  </span>
                  <span className="font-semibold">× {n}</span>
                </li>
              ))}
            {res.plates.length === 0 && <li className="text-sm text-subtle">Just the bar.</li>}
          </ul>
        </>
      }
    />
  );
}
