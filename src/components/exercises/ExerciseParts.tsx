"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { muscleLabel } from "@/data/exercises/muscles";
import { lifts, levels, roundLoad, type Lift, type Sex } from "@/lib/calc/strength";
import { BodyMap, type Gender } from "../body/BodyMap";
import { Segmented } from "../calc/ui";

/** Plays the start → end photos as a slow loop so the movement is visible. */
export function ExerciseAnimator({ images, name }: { images: string[]; name: string }) {
  const reduce = useReducedMotion();
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing || reduce || images.length < 2) return;
    const t = setInterval(() => setFrame((f) => (f + 1) % images.length), 1400);
    return () => clearInterval(t);
  }, [playing, reduce, images.length]);

  return (
    <div className="card overflow-hidden">
      <div className="relative aspect-[3/2] bg-[#e9e6df]">
        <AnimatePresence initial={false}>
          <motion.div key={frame} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }} className="absolute inset-0">
            <Image src={images[frame]} alt={`${name}, ${frame === 0 ? "start" : "end"} position`} fill priority sizes="(min-width: 1024px) 55vw, 100vw" className="object-cover" />
          </motion.div>
        </AnimatePresence>
        <span className="absolute top-3 left-3 rounded-sm bg-ink px-2 py-0.5 text-xs font-semibold text-paper">
          {frame === 0 ? "Start" : "Finish"}
        </span>
      </div>
      <div className="flex items-center gap-2 p-3">
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          className="rounded-md bg-brand px-4 py-2 text-sm font-semibold text-ink"
          aria-label={playing ? "Pause animation" : "Play animation"}
        >
          {playing ? "❚❚ Pause" : "▶ Play"}
        </button>
        {images.map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => {
              setPlaying(false);
              setFrame(i);
            }}
            className={`rounded-md px-4 py-2 text-sm transition ${frame === i ? "bg-white/10 text-paper" : "text-muted hover:text-paper"}`}
          >
            {i === 0 ? "Start" : "Finish"}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Front + back mini body map: primary muscles solid yellow, secondary faded.
 * Interactive: hover shows the muscle name; tapping any muscle (on the map or
 * in the chips) opens the exercise library filtered to that muscle.
 */
export function MusclesWorked({ primary, secondary }: { primary: string[]; secondary: string[] }) {
  const [gender, setGender] = useState<Gender>("male");
  const router = useRouter();
  const open = (slug: string) => router.push(`/exercises?muscle=${encodeURIComponent(slug)}`);

  return (
    <div className="card p-5">
      <div>
        <p className="font-semibold">Muscles worked</p>
        <div className="-mt-1">
          <Segmented
            value={gender}
            onChange={setGender}
            options={[
              { value: "male", label: "♂ Male" },
              { value: "female", label: "♀ Female" },
            ]}
          />
        </div>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={gender}
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.97 }}
          transition={{ duration: 0.2 }}
          className="mt-3 grid grid-cols-2 gap-2"
        >
          {(["front", "back"] as const).map((s) => (
            <div key={s}>
              <BodyMap gender={gender} side={s} selected={primary} secondary={secondary} onToggle={open} className="aspect-[1/2]" />
              <p className="mt-1 text-center text-[0.7rem] tracking-wider text-subtle uppercase">{s}</p>
            </div>
          ))}
        </motion.div>
      </AnimatePresence>

      <div className="mt-4 space-y-3 border-t border-line pt-4">
        {[
          { label: "Primary", list: primary, cls: "bg-brand text-ink" },
          { label: "Secondary", list: secondary, cls: "bg-brand-soft text-brand" },
        ]
          .filter((g) => g.list.length)
          .map((g) => (
            <div key={g.label} className="flex flex-wrap items-center gap-2">
              <span className="w-20 text-xs text-subtle">{g.label}</span>
              {g.list.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => open(m)}
                  className={`h-8 rounded-md px-2.5 text-sm font-medium transition-colors hover:brightness-110 ${g.cls}`}
                >
                  {muscleLabel(m)} →
                </button>
              ))}
            </div>
          ))}
        <p className="text-xs text-subtle">Tap a muscle to see more exercises for it.</p>
      </div>
    </div>
  );
}

/** Bodyweight-based standards table in kg (our own ratio estimates). */
export function StandardsTable({ lift, compact = false }: { lift: Lift; compact?: boolean }) {
  const [sex, setSex] = useState<Sex>("male");
  const weights = compact ? [50, 60, 70, 80, 90, 100] : [45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 110, 120];
  const ratios = lifts[lift][sex];
  return (
    <div>
      <div className="w-56">
        <Segmented
          value={sex}
          onChange={setSex}
          options={[
            { value: "male", label: "Male" },
            { value: "female", label: "Female" },
          ]}
        />
      </div>
      {/* Fits a 360px phone without sideways scrolling: short headers + tight cells on mobile */}
      <div className="mt-4 overflow-x-auto rounded-2xl border border-line">
        <table className="w-full text-xs sm:text-sm">
          <thead className="bg-white/[0.04] text-left text-subtle">
            <tr>
              <th className="px-2 py-3 font-medium sm:px-4">
                <span className="sm:hidden">BW</span>
                <span className="hidden sm:inline">Bodyweight</span>
              </th>
              {levels.map((l) => (
                <th key={l} className="px-2 py-3 font-medium sm:px-4">
                  <abbr title={l} className="no-underline sm:hidden">
                    {l === "Elite" ? l : l.slice(0, 3)}
                  </abbr>
                  <span className="hidden sm:inline">{l}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weights.map((bw) => (
              <tr key={bw} className="border-t border-line">
                <td className="px-2 py-2.5 font-semibold whitespace-nowrap sm:px-4">{bw} kg</td>
                {ratios.map((r, i) => (
                  <td key={i} className={`px-2 py-2.5 tabular-nums sm:px-4 ${i === 2 ? "text-brand" : "text-muted"}`}>
                    {roundLoad(r * bw)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-subtle">One-rep max in kg, including a 20 kg bar. Strong Fitness Club estimates by bodyweight ratio.</p>
    </div>
  );
}
