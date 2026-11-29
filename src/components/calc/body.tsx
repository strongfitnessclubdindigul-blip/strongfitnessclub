"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { bmi, bmiBand, bmiBands, bodyFatCategory, healthyRange, idealWeights, navyBodyFat } from "@/lib/calc/body";
import type { Sex } from "@/lib/calc/strength";
import { AnimatedNumber, Bar, CalcLayout, Gauge, NumberField, Segmented, Stat } from "./ui";

const sexOptions = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
] as const;

// ── BMI ─────────────────────────────────────────────────
const MIN = 15;
const MAX = 35;
const pos = (v: number) => Math.min(100, Math.max(0, ((v - MIN) / (MAX - MIN)) * 100));

export function BmiCalc() {
  const [cm, setCm] = useState(170);
  const [kg, setKg] = useState(70);
  const v = bmi(kg, cm);
  const band = bmiBand(v);
  const range = healthyRange(cm);

  return (
    <CalcLayout
      inputs={
        <>
          <NumberField label="Height" unit="cm" value={cm} onChange={setCm} min={120} max={220} />
          <NumberField label="Weight" unit="kg" value={kg} onChange={setKg} min={25} max={200} step={0.5} />
        </>
      }
      results={
        <>
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-sm text-subtle">Your BMI</p>
              <p className="font-display text-7xl">
                <AnimatedNumber value={v} decimals={1} />
              </p>
            </div>
            <p className="rounded-md px-3 py-1 text-sm font-bold text-ink" style={{ background: band.color }}>
              {band.label}
            </p>
          </div>

          <div className="relative mt-8">
            <div className="flex h-3 overflow-hidden rounded-full">
              {[18.5, 23, 25, MAX].map((max, i) => {
                const lo = i === 0 ? MIN : [18.5, 23, 25][i - 1];
                return <span key={max} style={{ width: `${((max - lo) / (MAX - MIN)) * 100}%`, background: bmiBands[i].color, opacity: 0.75 }} />;
              })}
            </div>
            <motion.span
              className="absolute -top-2 h-7 w-1 -translate-x-1/2 rounded-full bg-paper shadow"
              initial={false}
              animate={{ left: `${pos(v)}%` }}
              transition={{ type: "spring", stiffness: 260, damping: 26 }}
            />
            <div className="relative mt-2 h-4 text-xs text-subtle">
              {[18.5, 23, 25].map((t) => (
                <span key={t} className="absolute -translate-x-1/2" style={{ left: `${pos(t)}%` }}>
                  {t}
                </span>
              ))}
            </div>
          </div>

          <p className="mt-6 text-muted">{band.advice}</p>
          <div className="mt-6 grid grid-cols-2 gap-2">
            <Stat label="Healthy weight for you" accent>
              {range.min.toFixed(0)} – {range.max.toFixed(0)} kg
            </Stat>
            <Stat label={kg > range.max ? "To lose" : kg < range.min ? "To gain" : "Status"}>
              {kg > range.max ? `${(kg - range.max).toFixed(1)} kg` : kg < range.min ? `${(range.min - kg).toFixed(1)} kg` : "In range ✓"}
            </Stat>
          </div>
          <p className="mt-6 text-xs text-subtle">Asian-Indian cut-offs: healthy 18.5–22.9, overweight 23–24.9, obese 25+.</p>
        </>
      }
    />
  );
}

// ── Body fat ────────────────────────────────────────────
export function BodyFatCalc() {
  const [sex, setSex] = useState<Sex>("male");
  const [cm, setCm] = useState(170);
  const [neck, setNeck] = useState(38);
  const [waist, setWaist] = useState(86);
  const [hip, setHip] = useState(96);
  const [kg, setKg] = useState(72);
  const pct = Math.max(0, navyBodyFat(sex, cm, neck, waist, hip));
  const cat = bodyFatCategory(sex, pct);
  const fatKg = (kg * pct) / 100;

  return (
    <CalcLayout
      inputs={
        <>
          <Segmented label="Gender" value={sex} onChange={setSex} options={sexOptions} />
          <NumberField label="Height" unit="cm" value={cm} onChange={setCm} min={130} max={210} />
          <NumberField label="Weight" unit="kg" value={kg} onChange={setKg} min={35} max={180} step={0.5} />
          <NumberField label="Neck" unit="cm" value={neck} onChange={setNeck} min={25} max={60} step={0.5} hint="Below the Adam's apple" />
          <NumberField label="Waist" unit="cm" value={waist} onChange={setWaist} min={50} max={160} step={0.5} hint={sex === "male" ? "At the navel" : "Narrowest point"} />
          {sex === "female" && <NumberField label="Hip" unit="cm" value={hip} onChange={setHip} min={60} max={170} step={0.5} hint="Widest point" />}
        </>
      }
      results={
        <>
          <Gauge pct={(pct / 45) * 100}>
            <p className="text-sm text-subtle">Body fat</p>
            <p className="font-display text-6xl">
              <AnimatedNumber value={pct} decimals={1} suffix="%" />
            </p>
          </Gauge>
          <div className="mt-6 grid grid-cols-3 gap-2">
            <Stat label="Category" accent>
              {cat}
            </Stat>
            <Stat label="Fat mass">
              <AnimatedNumber value={fatKg} decimals={1} /> kg
            </Stat>
            <Stat label="Lean mass">
              <AnimatedNumber value={kg - fatKg} decimals={1} /> kg
            </Stat>
          </div>
          <p className="mt-6 text-xs text-subtle">U.S. Navy tape method. Accuracy ±3–4%. At the gym we measure monthly for a consistent trend.</p>
        </>
      }
    />
  );
}

// ── Ideal weight ────────────────────────────────────────
export function IdealWeightCalc() {
  const [sex, setSex] = useState<Sex>("male");
  const [cm, setCm] = useState(170);
  const [kg, setKg] = useState(72);
  const range = healthyRange(cm);
  const formulas = idealWeights(sex, cm);
  const maxKg = Math.max(...formulas.map((f) => f.kg), range.max, kg) * 1.1;

  return (
    <CalcLayout
      inputs={
        <>
          <Segmented label="Gender" value={sex} onChange={setSex} options={sexOptions} />
          <NumberField label="Height" unit="cm" value={cm} onChange={setCm} min={130} max={210} />
          <NumberField label="Current weight" unit="kg" value={kg} onChange={setKg} min={30} max={180} step={0.5} />
        </>
      }
      results={
        <>
          <p className="text-sm text-subtle">Healthy range for Indians</p>
          <p className="font-display text-6xl">
            <AnimatedNumber value={range.min} />–<AnimatedNumber value={range.max} />
            <span className="ml-2 text-2xl text-subtle">kg</span>
          </p>
          <p className="mt-2 text-sm text-muted">Based on Asian BMI 18.5 – 22.9</p>

          <div className="mt-8 space-y-4">
            {formulas.map((f) => (
              <div key={f.name}>
                <div className="flex justify-between text-sm">
                  <span className="font-semibold">{f.name}</span>
                  <span className="text-muted">{f.kg.toFixed(1)} kg</span>
                </div>
                <Bar className="mt-2 h-2" pct={(f.kg / maxKg) * 100} />
              </div>
            ))}
            <div>
              <div className="flex justify-between text-sm">
                <span className="font-semibold text-brand">You</span>
                <span className="text-muted">{kg} kg</span>
              </div>
              <Bar className="mt-2 h-2" pct={(kg / maxKg) * 100} color="#f5f5f4" />
            </div>
          </div>
          <p className="mt-6 text-xs text-subtle">Formulas were built on Western populations; the Asian BMI range is the better guide for most Indians.</p>
        </>
      }
    />
  );
}
