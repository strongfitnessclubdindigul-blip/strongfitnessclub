"use client";

import { useState } from "react";
import { dots, ipfGl, scoreBand, wilks, type GlEvent, type Sex } from "@/lib/calc/strength";
import { AnimatedNumber, Bar, CalcLayout, Gauge, NumberField, Segmented, Stat } from "./ui";

const sexOptions = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
] as const;

type Mode = "total" | "dots" | "wilks" | "ipf-gl";

const glEvents = [
  { value: "classic-pl", label: "Classic PL" },
  { value: "equipped-pl", label: "Equipped PL" },
  { value: "classic-bench", label: "Classic bench" },
  { value: "equipped-bench", label: "Equipped bench" },
] as const;

/**
 * One engine for Powerlifting Total, DOTS, Wilks and IPF GL.
 * `mode` decides which score is the headline.
 */
export function PowerliftingCalc({ mode = "total" }: { mode?: Mode }) {
  const [sex, setSex] = useState<Sex>("male");
  const [bw, setBw] = useState(75);
  const [squat, setSquat] = useState(140);
  const [bench, setBench] = useState(100);
  const [dead, setDead] = useState(180);
  const [event, setEvent] = useState<GlEvent>("classic-pl");
  const benchOnly = mode === "ipf-gl" && event.includes("bench");
  const total = benchOnly ? bench : squat + bench + dead;

  const scores = {
    dots: dots(total, bw, sex),
    wilks: wilks(total, bw, sex),
    gl: ipfGl(total, bw, sex, event),
  };
  const headline = mode === "wilks" ? scores.wilks : mode === "ipf-gl" ? scores.gl : scores.dots;
  const headlineLabel = mode === "wilks" ? "Wilks score" : mode === "ipf-gl" ? "IPF GL points" : "DOTS score";
  // One consistent level for every mode, based on DOTS
  const band = scoreBand(scores.dots);

  return (
    <CalcLayout
      inputs={
        <>
          <Segmented label="Gender" value={sex} onChange={setSex} options={sexOptions} />
          {mode === "ipf-gl" && <Segmented label="Event" value={event} onChange={setEvent} options={glEvents} />}
          <NumberField label="Bodyweight" unit="kg" value={bw} onChange={setBw} min={40} max={200} step={0.5} />
          {!benchOnly && <NumberField label="Squat 1RM" unit="kg" value={squat} onChange={setSquat} min={0} max={500} step={2.5} />}
          <NumberField label="Bench press 1RM" unit="kg" value={bench} onChange={setBench} min={0} max={400} step={2.5} />
          {!benchOnly && <NumberField label="Deadlift 1RM" unit="kg" value={dead} onChange={setDead} min={0} max={500} step={2.5} />}
        </>
      }
      results={
        <>
          {mode === "total" ? (
            <>
              <p className="text-sm text-subtle">Powerlifting total</p>
              <p className="font-display text-7xl">
                <AnimatedNumber value={total} decimals={total % 1 ? 1 : 0} />
                <span className="ml-2 text-2xl text-subtle">kg</span>
              </p>
              <div className="mt-6 space-y-3">
                {[
                  { l: "Squat", v: squat },
                  { l: "Bench", v: bench },
                  { l: "Deadlift", v: dead },
                ].map((x) => (
                  <div key={x.l} className="grid grid-cols-[5rem_1fr_4.5rem] items-center gap-3 text-sm">
                    <span className="text-muted">{x.l}</span>
                    <Bar pct={total ? (x.v / total) * 100 : 0} />
                    <span className="text-right font-semibold">{x.v} kg</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <Gauge pct={(headline / (mode === "ipf-gl" ? 130 : 600)) * 100}>
              <p className="text-sm text-subtle">{headlineLabel}</p>
              <p className="font-display text-5xl">
                <AnimatedNumber value={headline} decimals={2} />
              </p>
            </Gauge>
          )}

          <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="Level" accent>
              {band}
            </Stat>
            <Stat label="DOTS">
              <AnimatedNumber value={scores.dots} decimals={1} />
            </Stat>
            <Stat label="Wilks">
              <AnimatedNumber value={scores.wilks} decimals={1} />
            </Stat>
            <Stat label="IPF GL">
              <AnimatedNumber value={scores.gl} decimals={1} />
            </Stat>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-2">
            <Stat label="Total × bodyweight">
              <AnimatedNumber value={bw ? total / bw : 0} decimals={2} />
            </Stat>
            <Stat label="Bodyweight">{bw} kg</Stat>
          </div>

          <p className="mt-6 text-xs text-subtle">
            DOTS and Wilks use the published coefficients. IPF GL uses the 2020 IPF formula. Levels are approximate.
          </p>
        </>
      }
    />
  );
}
