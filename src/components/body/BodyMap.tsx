"use client";

import { motion, AnimatePresence } from "motion/react";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { bodyPaths } from "@/data/body/paths";
import { muscleLabel, nonMuscle, type JointId } from "@/data/exercises/muscles";

export type Gender = "male" | "female";
export type Side = "front" | "back";

// Light anatomy on the dark card: readable at a glance, and yellow selections pop.
const COLORS = {
  base: "#d4d1c9",
  stroke: "#0a0a0a",
  inert: "#c2beb5",
  hover: "#f3e6b5",
  primary: "#ffc72c",
  secondary: "#f3e3a8",
};

type Point = { id: JointId; x: number; y: number };
type Box = { x: number; y: number; width: number; height: number };

/**
 * Place joint markers where two body segments meet (e.g. wrist = forearm ↔ hand),
 * found by sampling both outlines and taking the midpoint of their closest pair.
 * Works for any body shape (male / female, front / back).
 */
function jointPoints(svg: SVGSVGElement, side: Side): Point[] {
  const els = (slug: string, s?: "left" | "right") =>
    [...svg.querySelectorAll<SVGPathElement>(`path[data-slug="${slug}"]${s ? `[data-side="${s}"]` : ""}`)];

  const samples = (paths: SVGPathElement[], n = 48) =>
    paths.flatMap((p) => {
      const len = p.getTotalLength();
      return Array.from({ length: n }, (_, i) => p.getPointAtLength((len * i) / n));
    });

  const box = (paths: SVGPathElement[]): Box | null => {
    if (!paths.length) return null;
    const bs = paths.map((e) => e.getBBox());
    const x = Math.min(...bs.map((b) => b.x));
    const y = Math.min(...bs.map((b) => b.y));
    return { x, y, width: Math.max(...bs.map((b) => b.x + b.width)) - x, height: Math.max(...bs.map((b) => b.y + b.height)) - y };
  };

  /** Midpoint of the closest pair of points between two segments. */
  const meet = (a: SVGPathElement[], b: SVGPathElement[]) => {
    if (!a.length || !b.length) return null;
    const pa = samples(a);
    const pb = samples(b);
    let best = { d: Infinity, x: 0, y: 0 };
    for (const p of pa)
      for (const q of pb) {
        const d = (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
        if (d < best.d) best = { d, x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
      }
    return { x: best.x, y: best.y };
  };

  const pts: Point[] = [];
  const push = (id: JointId, p: { x: number; y: number } | null) => p && pts.push({ id, ...p });
  const at = (b: Box | null, fx: number, fy: number) => (b ? { x: b.x + b.width * fx, y: b.y + b.height * fy } : null);

  push("neck", at(box(els("neck")), 0.5, 0.45));
  for (const s of ["left", "right"] as const) {
    push("shoulder", at(box(els("deltoids", s)), 0.5, 0.32));
    push("elbow", meet(els(side === "front" ? "biceps" : "triceps", s), els("forearm", s)));
    push("wrist", meet(els("forearm", s), els("hands", s)));
    if (side === "front") {
      push("hip", meet(els("quadriceps", s), els("obliques", s)) ?? at(box(els("quadriceps", s)), 0.5, 0.05));
      push("knee", at(box(els("knees", s)), 0.5, 0.5) ?? meet(els("quadriceps", s), els("tibialis", s)));
      push("ankle", meet(els("tibialis", s).length ? els("tibialis", s) : els("calves", s), els("feet", s)));
    } else {
      const g = box(els("gluteal", s));
      push("hip", at(g, s === "left" ? 0.3 : 0.7, 0.4));
      push("knee", meet(els("hamstring", s), els("calves", s)));
      push("ankle", meet(els("calves", s), els("feet", s)));
    }
  }
  if (side === "back") push("lower-back", at(box(els("lower-back")), 0.5, 0.55));
  return pts;
}

export function BodyMap({
  gender,
  side,
  selected = [],
  secondary = [],
  onToggle,
  jointsMode = false,
  selectedJoint,
  onJoint,
  className = "",
}: {
  gender: Gender;
  side: Side;
  selected?: string[];
  secondary?: string[];
  onToggle?: (slug: string) => void;
  jointsMode?: boolean;
  selectedJoint?: JointId | null;
  onJoint?: (j: JointId) => void;
  className?: string;
}) {
  const view = bodyPaths[gender][side];
  const svgRef = useRef<SVGSVGElement>(null);
  const stripeId = `stripe-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [hover, setHover] = useState<string | null>(null);
  const [points, setPoints] = useState<Point[]>([]);
  const interactive = !!onToggle && !jointsMode;

  useLayoutEffect(() => {
    if (!jointsMode || !svgRef.current) return;
    setPoints(jointPoints(svgRef.current, side));
  }, [jointsMode, gender, side]);

  const fillFor = (slug: string) => {
    if (nonMuscle.has(slug)) return COLORS.inert;
    if (jointsMode) return COLORS.base;
    if (selected.includes(slug)) return COLORS.primary;
    // Secondary muscles use a striped fill so they read differently from primary at a glance
    if (secondary.includes(slug)) return `url(#${stripeId})`;
    if (interactive && hover === slug) return COLORS.hover;
    return COLORS.base;
  };

  return (
    <div className={`relative ${className}`}>
      <svg ref={svgRef} viewBox={view.viewBox} className="h-full w-full" role="group" aria-label={`${gender} body, ${side} view`}>
        <defs>
          <pattern id={stripeId} patternUnits="userSpaceOnUse" width="16" height="16" patternTransform="rotate(45)">
            <rect width="16" height="16" fill={COLORS.secondary} />
            <rect width="7" height="16" fill={COLORS.primary} />
          </pattern>
        </defs>
        {view.outline.map((d, i) => (
          <path key={`o${i}`} d={d} fill="#bdb9b0" stroke="#0a0a0a" strokeWidth={1.2} vectorEffect="non-scaling-stroke" />
        ))}
        {view.parts.map((p) => {
          const muscle = !nonMuscle.has(p.slug);
          const clickable = interactive && muscle;
          const groups = [
            ...p.left.map((d) => ({ d, s: "left" })),
            ...p.right.map((d) => ({ d, s: "right" })),
            ...p.common.map((d) => ({ d, s: "common" })),
          ];
          return (
            <g
              key={p.slug}
              role={clickable ? "button" : undefined}
              tabIndex={clickable ? 0 : undefined}
              aria-label={clickable ? `${muscleLabel(p.slug)}${selected.includes(p.slug) ? " (selected)" : ""}` : undefined}
              aria-pressed={clickable ? selected.includes(p.slug) : undefined}
              onClick={clickable ? () => onToggle?.(p.slug) : undefined}
              onKeyDown={clickable ? (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onToggle?.(p.slug)) : undefined}
              onMouseEnter={clickable ? () => setHover(p.slug) : undefined}
              onMouseLeave={clickable ? () => setHover(null) : undefined}
              className={clickable ? "cursor-pointer outline-none" : undefined}
            >
              {groups.map((g, i) => (
                <path
                  key={i}
                  d={g.d}
                  data-slug={p.slug}
                  data-side={g.s}
                  fill={fillFor(p.slug)}
                  stroke={COLORS.stroke}
                  strokeWidth={0.8}
                  vectorEffect="non-scaling-stroke"
                  style={{
                    transition: "fill 250ms, filter 200ms",
                    filter: clickable && hover === p.slug ? "brightness(1.12) drop-shadow(0 0 6px rgba(255,199,44,0.6))" : undefined,
                  }}
                />
              ))}
            </g>
          );
        })}

        {jointsMode &&
          points.map((pt, i) => {
            const on = selectedJoint === pt.id;
            return (
              <g
                key={`${pt.id}-${i}`}
                role="button"
                tabIndex={0}
                aria-label={`${pt.id} joint`}
                aria-pressed={on}
                onClick={() => onJoint?.(pt.id)}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onJoint?.(pt.id))}
                className="cursor-pointer outline-none"
              >
                <circle cx={pt.x} cy={pt.y} r={34} fill="transparent" />
                <motion.circle
                  cx={pt.x}
                  cy={pt.y}
                  initial={{ r: 0 }}
                  animate={{ r: on ? 18 : 13 }}
                  transition={{ type: "spring", stiffness: 300, damping: 18, delay: i * 0.02 }}
                  fill={on ? "#ffc72c" : "#0a0a0a"}
                  stroke="#ffc72c"
                  strokeWidth={4}
                  vectorEffect="non-scaling-stroke"
                />
                {on && (
                  <motion.circle
                    cx={pt.x}
                    cy={pt.y}
                    r={18}
                    fill="none"
                    stroke="#ffc72c"
                    strokeWidth={2}
                    vectorEffect="non-scaling-stroke"
                    initial={{ scale: 1, opacity: 0.8 }}
                    animate={{ scale: 2.4, opacity: 0 }}
                    transition={{ duration: 1.4, repeat: Infinity }}
                    style={{ transformOrigin: `${pt.x}px ${pt.y}px` }}
                  />
                )}
              </g>
            );
          })}
      </svg>

      {/* hover label */}
      <AnimatePresence>
        {interactive && hover && (
          <motion.span
            key={hover}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 rounded-full bg-paper px-3 py-1 text-xs font-semibold text-ink"
          >
            {muscleLabel(hover)}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}
