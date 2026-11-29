"use client";

import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { ExerciseLite } from "@/data/exercises/index";
import type { Routine } from "@/data/routines";

type Phase = "ready" | "work" | "rest" | "done";
type StepEx = Pick<ExerciseLite, "slug" | "name" | "images">;

/** Short beep using Web Audio (no audio files needed). */
function beep(ctx: AudioContext | null, freq = 880, ms = 120) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.15, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + ms / 1000);
  o.connect(g).connect(ctx.destination);
  o.start();
  o.stop(ctx.currentTime + ms / 1000);
}

function Ring({ pct, children, color }: { pct: number; children: React.ReactNode; color: string }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid h-40 w-40 place-items-center">
      <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" stroke="rgb(255 255 255 / 0.08)" strokeWidth="8" />
        <motion.circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={c}
          animate={{ strokeDashoffset: c * (1 - pct) }}
          transition={{ duration: 0.3, ease: "linear" }}
        />
      </svg>
      <div className="relative text-center">{children}</div>
    </div>
  );
}

type State = { idx: number; phase: Phase; left: number; running: boolean };
type Action = { type: "tick" } | { type: "goto"; idx: number } | { type: "play" } | { type: "pause" };

/** Pure timer state machine: work → rest → next work … → done. */
function makeReducer(routine: Routine) {
  return (s: State, a: Action): State => {
    switch (a.type) {
      case "goto":
        return { ...s, idx: a.idx, phase: s.phase === "ready" ? "ready" : "work", left: routine.steps[a.idx].seconds };
      case "play":
        if (s.phase === "done") return { idx: 0, phase: "work", left: routine.steps[0].seconds, running: true };
        return { ...s, phase: s.phase === "ready" ? "work" : s.phase, running: true };
      case "pause":
        return { ...s, running: false };
      case "tick": {
        if (!s.running || s.phase === "ready" || s.phase === "done") return s;
        if (s.left > 1) return { ...s, left: s.left - 1 };
        if (s.phase === "work") {
          if (s.idx >= routine.steps.length - 1) return { ...s, phase: "done", left: 0, running: false };
          if (routine.rest > 0) return { ...s, phase: "rest", left: routine.rest };
        }
        const i = s.idx + 1;
        return { ...s, idx: i, phase: "work", left: routine.steps[i].seconds };
      }
    }
  };
}

export function RoutinePlayer({ routine, exercises }: { routine: Routine; exercises: Record<string, StepEx> }) {
  const reducer = useMemo(() => makeReducer(routine), [routine]);
  const [state, dispatch] = useReducer(reducer, { idx: 0, phase: "ready", left: routine.steps[0].seconds, running: false });
  const { idx, phase, left, running } = state;
  const [sound, setSound] = useState(true);
  const [frame, setFrame] = useState(0);
  const audio = useRef<AudioContext | null>(null);
  const wake = useRef<{ release: () => Promise<void> } | null>(null);
  const latest = useRef(state);
  useEffect(() => {
    latest.current = state;
  }, [state]);

  const step = routine.steps[idx];
  const ex = exercises[step.slug];
  const next = routine.steps[idx + 1];
  const total = phase === "rest" ? routine.rest : step.seconds;
  const goTo = useCallback((i: number) => dispatch({ type: "goto", idx: i }), []);

  // One-second ticker; beeps for the last 3 seconds and at each switch
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      const cur = latest.current;
      if (sound && cur.phase !== "ready" && cur.phase !== "done") {
        if (cur.left <= 4 && cur.left > 1) beep(audio.current, 660, 90);
        if (cur.left === 1) beep(audio.current, 990, 220);
      }
      dispatch({ type: "tick" });
    }, 1000);
    return () => clearInterval(t);
  }, [running, sound]);

  // Animate exercise frames while working
  useEffect(() => {
    if (phase !== "work" || !running) return;
    const t = setInterval(() => setFrame((f) => (f + 1) % 2), 1200);
    return () => clearInterval(t);
  }, [phase, running]);

  // Keep the phone screen awake while the routine runs
  useEffect(() => {
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
    if (running && nav.wakeLock) nav.wakeLock.request("screen").then((l) => (wake.current = l)).catch(() => {});
    return () => {
      wake.current?.release().catch(() => {});
      wake.current = null;
    };
  }, [running]);

  const start = () => {
    if (!audio.current && typeof window !== "undefined") {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      audio.current = Ctx ? new Ctx() : null;
    }
    dispatch({ type: "play" });
  };

  const elapsed =
    routine.steps.slice(0, idx).reduce((s, x) => s + x.seconds + routine.rest, 0) + (phase === "rest" ? step.seconds + routine.rest - left : phase === "work" ? step.seconds - left : 0);
  const totalAll = routine.steps.reduce((s, x) => s + x.seconds, 0) + routine.rest * (routine.steps.length - 1);
  const color = phase === "rest" ? "#60a5fa" : "#ffc72c";

  return (
    <div className="grid gap-6 md:grid-cols-[1.3fr_1fr] md:items-start lg:grid-cols-[1.4fr_1fr]">
      <div className="card min-w-0 overflow-hidden">
        {/* overall progress */}
        <div className="h-1.5 bg-white/5">
          <motion.div className="h-full bg-brand" animate={{ width: `${Math.min(100, (elapsed / totalAll) * 100)}%` }} transition={{ duration: 0.4 }} />
        </div>

        <div className="relative aspect-[3/2] bg-[#e9e6df]">
          <AnimatePresence initial={false}>
            <motion.div
              key={`${(phase === "rest" ? next : step)?.slug}-${phase === "work" ? frame : 0}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: phase === "rest" ? 0.45 : 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4 }}
              className="absolute inset-0"
            >
              {(phase === "rest" ? exercises[next?.slug ?? ""] : ex)?.images[phase === "work" ? frame : 0] && (
                <Image
                  src={(phase === "rest" ? exercises[next!.slug] : ex).images[phase === "work" ? frame : 0]}
                  alt={(phase === "rest" ? exercises[next!.slug] : ex).name}
                  fill
                  priority
                  sizes="(min-width: 1024px) 55vw, 100vw"
                  className="object-cover"
                />
              )}
            </motion.div>
          </AnimatePresence>

          {phase === "rest" && (
            <div className="absolute inset-0 grid place-items-center bg-ink/60 text-center">
              <div>
                <p className="text-sm font-semibold tracking-widest text-sky-300 uppercase">Rest</p>
                <p className="mt-1 text-lg">Next: {exercises[next?.slug ?? ""]?.name}</p>
              </div>
            </div>
          )}
          {phase === "done" && (
            <div className="absolute inset-0 grid place-items-center bg-ink/85 text-center">
              <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
                <p className="text-5xl">🎉</p>
                <p className="mt-3 font-display text-3xl">Routine complete!</p>
                <p className="mt-1 text-muted">{Math.round(totalAll / 60)} minutes well spent.</p>
              </motion.div>
            </div>
          )}
          <span className="absolute top-3 left-3 rounded-sm bg-ink px-2 py-0.5 text-xs font-semibold text-paper">
            {idx + 1} / {routine.steps.length}
          </span>
        </div>

        <div className="flex flex-col items-center gap-6 p-6 sm:flex-row sm:items-center">
          <Ring pct={phase === "ready" ? 0 : phase === "done" ? 1 : 1 - left / total} color={color}>
            <p className="font-display text-5xl tabular-nums">{phase === "ready" ? step.seconds : phase === "done" ? "✓" : Math.max(0, left)}</p>
            <p className="text-xs text-subtle uppercase">{phase === "rest" ? "rest" : "seconds"}</p>
          </Ring>
          <div className="flex-1 text-center sm:text-left">
            <h2 className="font-display text-2xl sm:text-3xl">{ex?.name}</h2>
            <p className="mt-2 text-muted">{step.cue}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2 sm:justify-start">
              <button
                type="button"
                onClick={() => (running ? dispatch({ type: "pause" }) : start())}
                className="btn btn-primary min-w-32"
              >
                {running ? "❚❚ Pause" : phase === "ready" ? "▶ Start" : phase === "done" ? "↻ Again" : "▶ Resume"}
              </button>
              <button type="button" disabled={idx === 0} onClick={() => goTo(idx - 1)} className="btn btn-secondary disabled:opacity-40" aria-label="Previous exercise">
                ⏮
              </button>
              <button
                type="button"
                disabled={idx >= routine.steps.length - 1}
                onClick={() => goTo(idx + 1)}
                className="btn btn-secondary disabled:opacity-40"
                aria-label="Next exercise"
              >
                ⏭
              </button>
              <button type="button" onClick={() => setSound((s) => !s)} className="btn btn-secondary" aria-pressed={sound} aria-label="Toggle sound">
                {sound ? "🔔" : "🔕"}
              </button>
            </div>
          </div>
        </div>
      </div>

      <aside className="card min-w-0 p-5 md:sticky md:top-24">
        <p className="font-semibold">Routine</p>
        <ol className="mt-3 space-y-1.5">
          {routine.steps.map((s, i) => {
            const e = exercises[s.slug];
            const active = i === idx && phase !== "done";
            const doneStep = i < idx || phase === "done";
            return (
              <li key={`${s.slug}-${i}`} className={`flex items-center gap-1 rounded-2xl transition ${active ? "bg-brand-soft" : "hover:bg-white/5"}`}>
                <button type="button" onClick={() => goTo(i)} className="flex min-w-0 flex-1 items-center gap-3 p-2 text-left">
                  <span className="relative h-11 w-14 shrink-0 overflow-hidden rounded-lg bg-[#e9e6df]">
                    {e?.images[0] && <Image src={e.images[0]} alt="" fill sizes="56px" className="object-cover" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-sm font-semibold ${active ? "text-brand" : doneStep ? "text-subtle line-through" : ""}`}>{e?.name}</span>
                    <span className="text-xs text-subtle">{s.seconds}s</span>
                  </span>
                </button>
                <Link href={`/exercises/${s.slug}`} className="px-3 py-2 text-xs text-subtle hover:text-paper" aria-label={`How to do ${e?.name}`}>
                  ⓘ
                </Link>
              </li>
            );
          })}
        </ol>
      </aside>
    </div>
  );
}
