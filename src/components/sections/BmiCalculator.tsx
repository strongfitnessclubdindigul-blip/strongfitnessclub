"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { useId, useState } from "react";
import { SectionHeading } from "../SectionHeading";

// Asian / Indian BMI cut-offs (WHO expert consultation for Asian populations)
const bands = [
  { max: 18.5, label: "Underweight", program: "Weight Gain", advice: "Build healthy mass with strength training and a calorie-surplus diet." },
  { max: 23, label: "Healthy", program: "Strength", advice: "You're in range. Build strength and stamina to stay fit for life." },
  { max: 25, label: "Overweight", program: "Weight Loss", advice: "Cardio plus strength and a clean diet will bring you into range." },
  { max: Infinity, label: "Obese", program: "Weight Loss", advice: "Start with guided, low-impact training and a structured diet. We'll go at your pace." },
];
const MIN = 15;
const MAX = 35;

function Slider({ label, unit, value, min, max, onChange }: { label: string; unit: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  const id = useId();
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="text-[0.95rem] font-medium text-muted">
          {label}
        </label>
        <p className="font-display text-4xl tabular-nums">
          {value}
          <span className="ml-1 text-base text-muted">{unit}</span>
        </p>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="range-touch mt-3"
        style={{ "--pct": `${pct}%` } as React.CSSProperties}
      />
    </div>
  );
}

export function BmiCalculator() {
  const reduce = useReducedMotion();
  const [h, setH] = useState(170);
  const [w, setW] = useState(72);
  const bmi = w / (h / 100) ** 2;
  const band = bands.find((b) => bmi < b.max)!;
  const pos = Math.min(100, Math.max(0, ((bmi - MIN) / (MAX - MIN)) * 100));
  const ticks = [18.5, 23, 25];

  return (
    <section id="bmi" className="section bg-ink-2">
      <div className="container-x">
        <SectionHeading
          center
          eyebrow="BMI check"
          title={
            <>
              Know where <span className="text-brand">you start.</span>
            </>
          }
          text="Move the sliders. Uses Asian-Indian BMI ranges."
        />

        <div className="card mx-auto mt-12 grid max-w-5xl gap-12 p-6 sm:p-10 lg:grid-cols-2">
          <div className="space-y-10">
            <Slider label="Height" unit="cm" value={h} min={130} max={210} onChange={setH} />
            <Slider label="Weight" unit="kg" value={w} min={35} max={160} onChange={setW} />
          </div>

          <div aria-live="polite">
            <div className="flex items-end justify-between gap-6">
              <div>
                <p className="text-sm text-subtle">Your BMI</p>
                <p className="font-display text-7xl tabular-nums">{bmi.toFixed(1)}</p>
              </div>
              <p className="rounded-full bg-brand-soft px-4 py-1.5 text-sm font-semibold text-brand">{band.label}</p>
            </div>

            <div className="relative mt-6">
              <div className="flex h-2 gap-1">
                <span className="flex-[3.5] rounded-l-full bg-white/15" />
                <span className="flex-[4.5] bg-brand/70" />
                <span className="flex-[2] bg-white/25" />
                <span className="flex-[10] rounded-r-full bg-white/10" />
              </div>
              <motion.span
                className="absolute -top-2 h-6 w-[3px] -translate-x-1/2 rounded-full bg-paper"
                animate={{ left: `${pos}%` }}
                transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 300, damping: 30 }}
              />
              <div className="relative mt-3 h-4 text-xs text-muted">
                {ticks.map((t) => (
                  <span key={t} className="absolute -translate-x-1/2" style={{ left: `${((t - MIN) / (MAX - MIN)) * 100}%` }}>
                    {t}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-8 rounded-2xl bg-white/[0.03] p-5">
              <p className="text-sm text-subtle">Suggested program</p>
              <p className="mt-1 text-xl font-semibold">{band.program}</p>
              <p className="mt-1 text-[0.95rem] text-muted">{band.advice}</p>
              <Link href="/#contact" className="btn btn-primary mt-5 w-full sm:w-auto">
                Book a free assessment
              </Link>
            </div>
          </div>
        </div>
        <p className="mt-8 text-center">
          <Link href="/calculators" className="inline-flex items-center gap-2 font-semibold text-brand hover:underline">
            Explore all 16 fitness calculators →
          </Link>
        </p>
      </div>
    </section>
  );
}
