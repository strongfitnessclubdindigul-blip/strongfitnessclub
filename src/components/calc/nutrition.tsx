"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Icon } from "../Icon";
import {
  activityLevels,
  bmr,
  bmrHarris,
  CM_PER_IN,
  KG_PER_LB,
  dailyDelta,
  indianFoods,
  macros,
  macroSplits,
  proteinFoods,
  proteinGoals,
  tdee,
  waterLitres,
  type ActivityId,
} from "@/lib/calc/body";
import type { Sex } from "@/lib/calc/strength";
import { AnimatedNumber, Bar, CalcLayout, NumberField, RichSelect, Segmented, Stat, TickDial } from "./ui";

const sexOptions = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
] as const;

// ── Calorie ─────────────────────────────────────────────
type GoalId = "lose" | "maintain" | "gain";
const goalButtons: { value: GoalId; label: string; icon: string }[] = [
  { value: "lose", label: "Lose fat", icon: "flame" },
  { value: "maintain", label: "Maintain", icon: "scale" },
  { value: "gain", label: "Build muscle", icon: "muscle" },
];
const paces = {
  lose: [0.25, 0.5, 0.75],
  gain: [0.25, 0.5],
} as const;
const activityIcon: Record<ActivityId, string> = {
  sedentary: "clock",
  light: "sprout",
  moderate: "bike",
  active: "barbell",
  athlete: "trophy",
};

export function CalorieCalc() {
  const [sex, setSex] = useState<Sex>("male");
  const [units, setUnits] = useState<"metric" | "imperial">("metric");
  const [age, setAge] = useState(28);
  const [cm, setCm] = useState(170);
  const [kg, setKg] = useState(72);
  const [activity, setActivity] = useState<ActivityId>("moderate");
  const [goal, setGoal] = useState<GoalId>("maintain");
  const [pace, setPace] = useState(0.5);
  const [formula, setFormula] = useState<"mifflin" | "harris">("mifflin");

  const imperial = units === "imperial";
  const totalIn = Math.round(cm / CM_PER_IN);
  const ft = Math.floor(totalIn / 12);
  const inch = totalIn % 12;
  const lb = Math.round(kg / KG_PER_LB);

  const b = formula === "mifflin" ? bmr(sex, kg, cm, age) : bmrHarris(sex, kg, cm, age);
  const maintain = tdee(b, activity);
  const floor = sex === "male" ? 1500 : 1200;
  const loseKg = Math.min(pace, 0.75);
  const gainKg = Math.min(pace, 0.5);
  const options = {
    lose: Math.max(floor, maintain - dailyDelta(loseKg)),
    maintain,
    gain: maintain + dailyDelta(gainKg),
  };
  const target = options[goal];
  const weekly = goal === "lose" ? -loseKg : goal === "gain" ? gainKg : 0;
  const floored = goal === "lose" && maintain - dailyDelta(loseKg) < floor;
  const wUnit = imperial ? "lb" : "kg";
  const fmtW = (k: number) => (imperial ? +(k / KG_PER_LB).toFixed(1) : k);

  const pickGoal = (g: GoalId) => {
    setGoal(g);
    if (g === "gain" && pace > 0.5) setPace(0.5);
  };

  return (
    <CalcLayout
      inputs={
        <>
          <Segmented label="Gender" value={sex} onChange={setSex} options={sexOptions} />
          <Segmented
            label="Units"
            value={units}
            onChange={setUnits}
            options={[
              { value: "metric", label: "Metric (kg, cm)" },
              { value: "imperial", label: "Imperial (lb, ft)" },
            ]}
          />
          <NumberField label="Age" unit="yrs" value={age} onChange={setAge} min={14} max={80} scale />
          {imperial ? (
            <div className="grid grid-cols-2 gap-3">
              <NumberField label="Height (feet)" unit="ft" value={ft} onChange={(f) => setCm((f * 12 + inch) * CM_PER_IN)} min={4} max={7} scale />
              <NumberField label="Height (inches)" unit="in" value={inch} onChange={(i) => setCm((ft * 12 + i) * CM_PER_IN)} min={0} max={11} scale />
            </div>
          ) : (
            <NumberField label="Height" unit="cm" value={Math.round(cm)} onChange={setCm} min={130} max={210} scale />
          )}
          {imperial ? (
            <NumberField label="Weight" unit="lb" value={lb} onChange={(v) => setKg(v * KG_PER_LB)} min={77} max={400} scale />
          ) : (
            <NumberField label="Weight" unit="kg" value={Math.round(kg * 2) / 2} onChange={setKg} min={35} max={180} step={0.5} scale />
          )}
          <RichSelect
            label="Activity level"
            value={activity}
            onChange={setActivity}
            options={activityLevels.map((a) => ({ value: a.id, label: a.label, hint: a.hint, icon: <Icon name={activityIcon[a.id]} className="h-5 w-5" /> }))}
          />
          <div>
            <p className="text-[0.95rem] font-medium text-muted">Goal</p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {goalButtons.map((g) => {
                const on = goal === g.value;
                return (
                  <button
                    key={g.value}
                    type="button"
                    aria-pressed={on}
                    onClick={() => pickGoal(g.value)}
                    className={`flex flex-col items-center gap-1.5 rounded-2xl border px-2 py-3 text-sm font-semibold transition active:scale-95 ${
                      on ? "border-brand bg-brand text-ink" : "border-line text-muted hover:border-white/25 hover:text-paper"
                    }`}
                  >
                    <Icon name={g.icon} className="h-5 w-5" />
                    {g.label}
                  </button>
                );
              })}
            </div>
          </div>
          <AnimatePresence initial={false}>
            {goal !== "maintain" && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                <Segmented
                  label={`Pace (${wUnit} per week)`}
                  value={String(goal === "gain" ? gainKg : loseKg)}
                  onChange={(v) => setPace(Number(v))}
                  options={paces[goal].map((p) => ({ value: String(p), label: `${goal === "lose" ? "−" : "+"}${fmtW(p)} ${wUnit}` }))}
                />
              </motion.div>
            )}
          </AnimatePresence>
          <Segmented
            label="Formula"
            value={formula}
            onChange={setFormula}
            options={[
              { value: "mifflin", label: "Mifflin–St Jeor" },
              { value: "harris", label: "Harris–Benedict" },
            ]}
          />
        </>
      }
      results={
        <>
          <TickDial pct={target / 4500}>
            <div>
              <p className="text-xs font-semibold tracking-[0.2em] text-subtle uppercase">Daily target</p>
              <p className="font-display text-6xl sm:text-7xl">
                <AnimatedNumber value={target} />
              </p>
              <p className="text-muted">kcal / day</p>
            </div>
          </TickDial>
          {floored && <p className="mt-3 text-center text-sm text-amber-300">Kept at a safe minimum of {floor} kcal.</p>}

          <div className="mt-6 grid grid-cols-3 divide-x divide-line border-y border-line py-4 text-center">
            <div>
              <p className="text-xs text-subtle">BMR</p>
              <p className="mt-1 text-2xl font-bold">
                <AnimatedNumber value={b} />
              </p>
              <p className="text-xs text-subtle">kcal / day</p>
            </div>
            <div>
              <p className="text-xs text-subtle">Maintenance</p>
              <p className="mt-1 text-2xl font-bold text-brand">
                <AnimatedNumber value={maintain} />
              </p>
              <p className="text-xs text-subtle">kcal / day</p>
            </div>
            <div>
              <p className="text-xs text-subtle">Weekly change</p>
              <p className="mt-1 text-2xl font-bold">
                {weekly > 0 ? "+" : weekly < 0 ? "−" : ""}
                {fmtW(Math.abs(weekly))}
                <span className="ml-1 text-sm font-medium text-subtle">{wUnit}</span>
              </p>
              <p className="text-xs text-subtle">per week</p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 overflow-hidden rounded-2xl border border-line">
            {(["lose", "maintain", "gain"] as const).map((g) => {
              const on = goal === g;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => pickGoal(g)}
                  className={`relative px-2 py-3 text-center transition ${on ? "text-ink" : "hover:bg-white/5"}`}
                >
                  {on && <motion.span layoutId="cal-goal" className="absolute inset-0 bg-brand" transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
                  <span className="relative block font-semibold capitalize">{g}</span>
                  <span className={`relative block text-sm ${on ? "text-ink/75" : "text-subtle"}`}>
                    {Math.round(options[g]).toLocaleString("en-IN")} kcal
                  </span>
                </button>
              );
            })}
          </div>

          <p className="mt-8 text-sm font-medium text-muted">That&apos;s roughly…</p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {indianFoods.map((f) => (
              <div key={f.name} className="rounded-2xl bg-white/[0.04] p-4">
                <p className="font-display text-3xl text-brand">
                  <AnimatedNumber value={target / f.kcal} />
                </p>
                <p className="mt-1 text-sm font-semibold">{f.name}</p>
                <p className="text-xs text-subtle">
                  {f.unit} ≈ {f.kcal} kcal
                </p>
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-subtle">
              Based on {formula === "mifflin" ? "Mifflin–St Jeor" : "Harris–Benedict"} · Food values approximate · Adjust after 2–3 weeks
            </p>
            <Link href="/calculators/macro" className="text-sm font-semibold text-brand hover:underline">
              Split into macros →
            </Link>
          </div>
        </>
      }
    />
  );
}

// ── Macro ───────────────────────────────────────────────
type SplitId = (typeof macroSplits)[number]["id"];

export function MacroCalc() {
  const [kcal, setKcal] = useState(2200);
  const [split, setSplit] = useState<SplitId>("balanced");
  const [meals, setMeals] = useState(4);
  const s = macroSplits.find((x) => x.id === split)!;
  const m = macros(kcal, s.c, s.p, s.f);
  const rows = [
    { name: "Protein", g: m.protein, pct: s.p, color: "#ffc72c", kcalPer: 4 },
    { name: "Carbs", g: m.carbs, pct: s.c, color: "#60a5fa", kcalPer: 4 },
    { name: "Fat", g: m.fat, pct: s.f, color: "#f472b6", kcalPer: 9 },
  ];

  return (
    <CalcLayout
      inputs={
        <>
          <NumberField label="Daily calories" unit="kcal" value={kcal} onChange={setKcal} min={1000} max={5000} step={50} hint="Use the Calorie Calculator" />
          <Segmented label="Diet style" value={split} onChange={setSplit} options={macroSplits.map((x) => ({ value: x.id, label: x.label }))} />
          <NumberField label="Meals per day" unit="meals" value={meals} onChange={setMeals} min={2} max={6} />
        </>
      }
      results={
        <>
          <p className="text-sm text-subtle">Daily macro split · {s.c}/{s.p}/{s.f}</p>
          <div className="mt-4 flex h-5 overflow-hidden rounded-full">
            {rows.map((r) => (
              <motion.div key={r.name} initial={false} animate={{ width: `${r.pct}%` }} transition={{ type: "spring", stiffness: 140, damping: 22 }} style={{ background: r.color }} />
            ))}
          </div>

          <div className="mt-6 grid gap-2 sm:grid-cols-3">
            {rows.map((r) => (
              <div key={r.name} className="rounded-2xl bg-white/[0.04] p-4">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: r.color }} />
                  {r.name}
                </p>
                <p className="mt-2 font-display text-4xl">
                  <AnimatedNumber value={r.g} />
                  <span className="text-lg text-subtle">g</span>
                </p>
                <p className="text-xs text-subtle">
                  {r.pct}% · {Math.round(r.g * r.kcalPer)} kcal
                </p>
              </div>
            ))}
          </div>

          <p className="mt-8 text-sm font-medium text-muted">Per meal ({meals} meals)</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {rows.map((r) => (
              <Stat key={r.name} label={r.name}>
                <AnimatedNumber value={r.g / meals} />g
              </Stat>
            ))}
          </div>
          <p className="mt-6 text-xs text-subtle">ICMR-NIN suggests 45–65% of energy from carbohydrates and 20–30% from fat for most Indian adults.</p>
        </>
      }
    />
  );
}

// ── Protein ─────────────────────────────────────────────
type ProteinGoal = (typeof proteinGoals)[number]["id"];

export function ProteinCalc() {
  const [kg, setKg] = useState(70);
  const [goal, setGoal] = useState<ProteinGoal>("fit");
  const [diet, setDiet] = useState<"veg" | "nonveg">("veg");
  const g = proteinGoals.find((x) => x.id === goal)!;
  const grams = kg * g.gPerKg;
  const foods = proteinFoods.filter((f) => diet === "nonveg" || f.veg);

  return (
    <CalcLayout
      inputs={
        <>
          <NumberField label="Bodyweight" unit="kg" value={kg} onChange={setKg} min={35} max={180} step={0.5} />
          <Segmented label="Goal" value={goal} onChange={setGoal} options={proteinGoals.map((x) => ({ value: x.id, label: x.label }))} />
          <Segmented
            label="Diet"
            value={diet}
            onChange={setDiet}
            options={[
              { value: "veg", label: "Vegetarian" },
              { value: "nonveg", label: "Non-veg" },
            ]}
          />
        </>
      }
      results={
        <>
          <p className="text-sm text-subtle">Daily protein</p>
          <p className="font-display text-7xl">
            <AnimatedNumber value={grams} />
            <span className="ml-2 text-2xl text-subtle">g</span>
          </p>
          <p className="mt-2 text-sm text-muted">
            {g.gPerKg} g per kg · {g.hint}
          </p>

          <p className="mt-8 text-sm font-medium text-muted">One serving gives you</p>
          <ul className="mt-3 space-y-2.5">
            {foods.map((f) => (
              <li key={f.name} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 rounded-2xl bg-white/[0.04] px-4 py-3">
                <span>
                  <span className="font-semibold">{f.name}</span>
                  <span className="ml-2 text-sm text-subtle">{f.unit}</span>
                </span>
                <span className="text-sm font-semibold text-brand">{f.g} g</span>
                <span className="col-span-2">
                  <Bar pct={(f.g / grams) * 100} className="h-1.5" />
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-xs text-subtle">Mix several sources through the day. Values are approximate.</p>
        </>
      }
    />
  );
}

// ── Water ───────────────────────────────────────────────
export function WaterCalc() {
  const [kg, setKg] = useState(70);
  const [mins, setMins] = useState(60);
  const [hot, setHot] = useState<"yes" | "no">("yes");
  const litres = waterLitres(kg, mins, hot === "yes");
  const glasses = Math.round((litres * 1000) / 250);

  return (
    <CalcLayout
      inputs={
        <>
          <NumberField label="Bodyweight" unit="kg" value={kg} onChange={setKg} min={30} max={180} step={0.5} />
          <NumberField label="Workout per day" unit="min" value={mins} onChange={setMins} min={0} max={240} step={15} />
          <Segmented
            label="Weather"
            value={hot}
            onChange={setHot}
            options={[
              { value: "yes", label: "Hot / humid" },
              { value: "no", label: "Mild" },
            ]}
          />
        </>
      }
      results={
        <>
          <p className="text-sm text-subtle">Drink about</p>
          <p className="font-display text-7xl">
            <AnimatedNumber value={litres} decimals={1} />
            <span className="ml-2 text-2xl text-subtle">litres</span>
          </p>
          <p className="mt-2 text-sm text-muted">≈ {glasses} glasses of 250 ml</p>
          <div className="mt-8 grid grid-cols-8 gap-2 sm:grid-cols-10">
            {Array.from({ length: Math.min(glasses, 30) }).map((_, i) => (
              <motion.div
                key={i}
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ delay: i * 0.03, type: "spring", stiffness: 260, damping: 20 }}
                className="relative h-12 origin-bottom overflow-hidden rounded-b-lg rounded-t-sm border border-sky-300/30"
              >
                <div className="absolute inset-x-0 bottom-0 h-3/4 bg-sky-400/60" />
              </motion.div>
            ))}
          </div>
          <p className="mt-6 text-xs text-subtle">
            35 ml per kg, +500 ml per 30 min of training, +500 ml in hot weather. Drink more if you sweat heavily.
          </p>
        </>
      }
    />
  );
}
