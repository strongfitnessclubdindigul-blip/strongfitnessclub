"use client";

import {
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from "motion/react";
import { useRef, useState } from "react";

/**
 * Signature scroll scene. Scrolling loads bumper plates onto a barbell one
 * pair at a time; each plate is one thing included in every membership.
 * With "reduce motion" on, the bar is shown fully loaded and nothing moves.
 */

const BAR_KG = 20;
const plates = [
  { kg: 25, h: 236, w: 40, color: "#ffc72c", ink: "#0b0b0b", title: "Personal diet plan", body: "Built around the local food you actually eat: idli, ragi, sundal, eggs, chicken." },
  { kg: 20, h: 204, w: 34, color: "#f4f3ef", ink: "#0b0b0b", title: "Custom workout chart", body: "Your own day-by-day plan, rewritten after every monthly assessment." },
  { kg: 15, h: 172, w: 29, color: "#2a2a2a", ink: "#ffc72c", title: "Weekly body checkup", body: "Weight, BMI, body-fat and waist re-measured every single week." },
  { kg: 10, h: 140, w: 24, color: "#ffc72c", ink: "#0b0b0b", title: "Progress on WhatsApp", body: "An achievement card each week and a full report every month." },
];
const TOTAL = BAR_KG + plates.reduce((s, p) => s + p.kg * 2, 0);
const windowFor = (i: number): [number, number] => [0.08 + i * 0.19, 0.22 + i * 0.19];

const VB_W = 1200;
const CY = 150;
const COLLAR_L = 395;
const COLLAR_R = VB_W - COLLAR_L;
const GAP = 3;
const offset = (i: number) => plates.slice(0, i).reduce((s, p) => s + p.w + GAP, 0);

function Plate({ i, side, progress }: { i: number; side: "l" | "r"; progress: MotionValue<number> }) {
  const p = plates[i];
  const finalX = side === "l" ? COLLAR_L - offset(i) - p.w : COLLAR_R + offset(i);
  const startX = side === "l" ? -p.w - 60 : VB_W + 60;
  const [a, b] = windowFor(i);
  const x = useTransform(progress, [a, b], [startX, finalX], { clamp: true });
  const y0 = CY - p.h / 2;

  return (
    <motion.g style={{ x }}>
      {/* bumper body */}
      <rect y={y0} width={p.w} height={p.h} rx={p.w * 0.22} fill={p.color} />
      {/* rim highlight + inner hub */}
      <rect x={2} y={y0 + 4} width={p.w - 4} height={6} rx={3} fill="#fff" opacity={0.18} />
      <rect x={p.w * 0.3} y={CY - 26} width={p.w * 0.4} height={52} rx={3} fill="#000" opacity={0.25} />
      <text
        x={p.w / 2}
        y={CY}
        textAnchor="middle"
        dominantBaseline="central"
        fill={p.ink}
        fontSize={Math.max(11, p.w * 0.36)}
        fontWeight={800}
        transform={`rotate(-90 ${p.w / 2} ${CY})`}
        style={{ fontFamily: "var(--font-head)" }}
      >
        {p.kg}
      </text>
    </motion.g>
  );
}

export function BarbellLoader() {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const full = useMotionValue(1);
  const progress = reduce ? full : scrollYProgress;

  const [weight, setWeight] = useState(reduce ? TOTAL : BAR_KG);
  const [loaded, setLoaded] = useState(reduce ? plates.length : 0);

  useMotionValueEvent(progress, "change", (v) => {
    let kg = BAR_KG;
    let count = 0;
    plates.forEach((p, i) => {
      const [a, b] = windowFor(i);
      const f = Math.min(1, Math.max(0, (v - a) / (b - a)));
      kg += p.kg * 2 * f;
      if (f >= 1) count++;
    });
    setWeight(Math.round(kg));
    setLoaded(count);
  });

  const liftY = useTransform(progress, [0.88, 0.97], [0, -36], { clamp: true });
  const bend = useTransform(progress, [0.88, 0.94, 0.99], [0, 9, 5], { clamp: true });
  const barPath = useTransform(bend, (d) => `M 30 ${CY} Q ${VB_W / 2} ${CY - d} ${VB_W - 30} ${CY}`);
  const track = useTransform(progress, [0.05, 0.9], ["0%", "100%"]);

  const active = Math.min(loaded, plates.length - 1);

  return (
    <section ref={ref} id="included" className="relative h-[320vh]" aria-labelledby="included-title">
      <div className="sticky top-0 flex h-[100svh] flex-col overflow-hidden">
        <div className="container-x flex flex-1 flex-col pt-24 pb-8 sm:pt-28">
          <div className="flex items-center justify-between border-t border-line pt-5">
            <p className="eyebrow text-muted">
              <span className="text-brand">●</span>
              <span className="ml-2">Included in every plan</span>
            </p>
            <p className="eyebrow hidden text-muted sm:block" aria-hidden>
              Scroll to load the bar
            </p>
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-12 lg:items-end">
            <h2 id="included-title" className="font-display text-[2.25rem] sm:text-5xl lg:col-span-8 lg:text-6xl">
              Every plan comes
              <br />
              <span className="text-brand">fully loaded.</span>
            </h2>
            <div className="lg:col-span-4 lg:text-right" aria-hidden>
              <p className="eyebrow text-muted">On the bar</p>
              <p className="font-display text-6xl whitespace-nowrap tabular-nums sm:text-7xl lg:text-8xl">
                {weight}
                <span className="ml-2 align-top text-2xl text-muted">kg</span>
              </p>
            </div>
          </div>

          <div className="relative my-auto py-4">
            <motion.svg viewBox={`0 0 ${VB_W} 300`} className="mx-auto w-full max-w-[1280px] overflow-visible" style={{ y: liftY }} aria-hidden>
              <defs>
                <linearGradient id="steel" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#f2f2f2" />
                  <stop offset="0.45" stopColor="#9a9a9a" />
                  <stop offset="1" stopColor="#5a5a5a" />
                </linearGradient>
              </defs>
              <motion.path d={barPath} stroke="url(#steel)" strokeWidth={11} strokeLinecap="round" fill="none" />
              {Array.from({ length: 22 }).map((_, k) => (
                <rect key={k} x={470 + k * 12} y={CY - 5.5} width={1.5} height={11} fill="#000" opacity={0.22} />
              ))}
              <rect x={30} y={CY - 11} width={COLLAR_L - 30} height={22} rx={5} fill="url(#steel)" />
              <rect x={COLLAR_R} y={CY - 11} width={VB_W - 30 - COLLAR_R} height={22} rx={5} fill="url(#steel)" />
              <rect x={COLLAR_L} y={CY - 24} width={14} height={48} rx={3} fill="#cfcfcf" />
              <rect x={COLLAR_R - 14} y={CY - 24} width={14} height={48} rx={3} fill="#cfcfcf" />
              {plates.map((_, i) => (
                <Plate key={`l${i}`} i={i} side="l" progress={progress} />
              ))}
              {plates.map((_, i) => (
                <Plate key={`r${i}`} i={i} side="r" progress={progress} />
              ))}
              <ellipse cx={VB_W / 2} cy={286} rx={420} ry={8} fill="#ffc72c" opacity={0.08} />
            </motion.svg>
          </div>

          {/* What each plate stands for */}
          <div aria-hidden>
            <div className="h-px bg-line">
              <motion.div className="h-px bg-brand" style={{ width: track }} />
            </div>
            <ol className="grid grid-cols-1 sm:grid-cols-4">
              {plates.map((p, i) => {
                const on = i < loaded;
                const isActive = i === active;
                return (
                  <li
                    key={p.title}
                    className={`pt-4 pr-4 transition-opacity duration-500 sm:pt-5 ${isActive ? "block" : "hidden sm:block"} ${
                      on || isActive ? "opacity-100" : "opacity-35"
                    }`}
                  >
                    <p className="eyebrow">
                      <span className={on ? "text-brand" : "text-muted"}>+{p.kg * 2}kg</span>
                      <span className="mx-2 text-paper/30">·</span>
                      <span className="text-muted">0{i + 1}</span>
                    </p>
                    <p className="mt-2 text-lg font-semibold text-paper">{p.title}</p>
                    <p className="mt-1 text-[0.95rem] text-muted">{p.body}</p>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>
      {/* The visual list above is decorative; screen readers get the full list here */}
      <ul className="sr-only">
        {plates.map((p) => (
          <li key={p.title}>
            {p.title}: {p.body}
          </li>
        ))}
      </ul>
    </section>
  );
}
