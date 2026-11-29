/**
 * Strength maths. All weights in kilograms.
 * Formulas are the standard published equations; the strength standards
 * below are Strong Fitness Club's own bodyweight-ratio estimates.
 */

export type Sex = "male" | "female";

// ── One-rep max ─────────────────────────────────────────
export const ormFormulas = {
  epley: { label: "Epley", fn: (w: number, r: number) => w * (1 + r / 30) },
  brzycki: { label: "Brzycki", fn: (w: number, r: number) => (w * 36) / (37 - r) },
  lombardi: { label: "Lombardi", fn: (w: number, r: number) => w * Math.pow(r, 0.1) },
  oconner: { label: "O'Conner", fn: (w: number, r: number) => w * (1 + 0.025 * r) },
  lander: { label: "Lander", fn: (w: number, r: number) => (100 * w) / (101.3 - 2.67123 * r) },
} as const;
export type OrmFormula = keyof typeof ormFormulas;

/** Estimated 1RM. A single rep is the 1RM itself. */
export function oneRepMax(weight: number, reps: number, formula: OrmFormula = "epley") {
  if (weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return weight;
  return ormFormulas[formula].fn(weight, Math.min(reps, 30));
}

/** Average of all formulas; the spread gives an honest range. */
export function oneRepMaxRange(weight: number, reps: number) {
  const values = (Object.keys(ormFormulas) as OrmFormula[]).map((f) => oneRepMax(weight, reps, f));
  return { min: Math.min(...values), max: Math.max(...values) };
}

/** Weight you could lift for `reps` reps given a 1RM (inverse Epley). */
export const repMax = (orm: number, reps: number) => (reps <= 1 ? orm : orm / (1 + reps / 30));

/** Round to the nearest loadable step (Indian gyms: 1.25 kg plates → 2.5 kg jumps). */
export const roundLoad = (kg: number, step = 2.5) => Math.round(kg / step) * step;

// ── Strength levels ─────────────────────────────────────
export const levels = ["Beginner", "Novice", "Intermediate", "Advanced", "Elite"] as const;
export type Level = (typeof levels)[number];

export const lifts = {
  squat: { label: "Squat", male: [0.75, 1.25, 1.5, 2.25, 2.75], female: [0.5, 0.75, 1.25, 1.5, 2.0] },
  bench: { label: "Bench Press", male: [0.5, 0.75, 1.0, 1.5, 2.0], female: [0.25, 0.5, 0.75, 1.0, 1.4] },
  deadlift: { label: "Deadlift", male: [1.0, 1.5, 2.0, 2.5, 3.0], female: [0.5, 1.0, 1.25, 1.75, 2.25] },
  ohp: { label: "Overhead Press", male: [0.35, 0.55, 0.75, 1.0, 1.3], female: [0.2, 0.35, 0.5, 0.75, 1.0] },
  row: { label: "Barbell Row", male: [0.5, 0.75, 1.0, 1.25, 1.6], female: [0.3, 0.5, 0.7, 0.9, 1.2] },
} as const;
export type Lift = keyof typeof lifts;

export function strengthLevel(lift: Lift, sex: Sex, bodyweight: number, orm: number) {
  const t = lifts[lift][sex];
  const ratio = bodyweight > 0 ? orm / bodyweight : 0;
  let idx = 0;
  for (let i = 0; i < t.length; i++) if (ratio >= t[i]) idx = i;

  // Score 0–100: each band is worth 20 points, interpolated inside the band
  const bands = [0, ...t];
  let score = 100;
  for (let i = 0; i < bands.length - 1; i++) {
    if (ratio < bands[i + 1]) {
      score = i * 20 + ((ratio - bands[i]) / (bands[i + 1] - bands[i])) * 20;
      break;
    }
  }
  score = Math.max(0, Math.min(100, score));

  const next = idx < t.length - 1 ? { level: levels[idx + 1], kg: t[idx + 1] * bodyweight } : null;
  return {
    ratio,
    level: levels[idx],
    score,
    standards: t.map((m, i) => ({ level: levels[i], kg: m * bodyweight })),
    next,
  };
}

// ── Powerlifting scores ─────────────────────────────────
const clampBw = (bw: number, sex: Sex) => Math.min(Math.max(bw, 40), sex === "male" ? 210 : 150);

export function wilks(total: number, bw: number, sex: Sex) {
  const x = clampBw(bw, sex);
  const c =
    sex === "male"
      ? [-216.0475144, 16.2606339, -0.002388645, -0.00113732, 7.01863e-6, -1.291e-8]
      : [594.31747775582, -27.23842536447, 0.82112226871, -0.00930733913, 4.731582e-5, -9.054e-8];
  const denom = c[0] + c[1] * x + c[2] * x ** 2 + c[3] * x ** 3 + c[4] * x ** 4 + c[5] * x ** 5;
  return (total * 500) / denom;
}

export function dots(total: number, bw: number, sex: Sex) {
  const x = clampBw(bw, sex);
  const c =
    sex === "male"
      ? [-0.000001093, 0.0007391293, -0.1918759221, 24.0900756, -307.75076]
      : [-0.0000010706, 0.0005158568, -0.1126655495, 13.6175032, -57.96288];
  const denom = c[0] * x ** 4 + c[1] * x ** 3 + c[2] * x ** 2 + c[3] * x + c[4];
  return (total * 500) / denom;
}

export type GlEvent = "classic-pl" | "equipped-pl" | "classic-bench" | "equipped-bench";
const GL: Record<Sex, Record<GlEvent, [number, number, number]>> = {
  male: {
    "classic-pl": [1199.72839, 1025.18162, 0.00921],
    "equipped-pl": [1236.25115, 1449.21864, 0.01644],
    "classic-bench": [320.98041, 281.40258, 0.01008],
    "equipped-bench": [381.22073, 733.79378, 0.02398],
  },
  female: {
    "classic-pl": [610.32796, 1045.59282, 0.03048],
    "equipped-pl": [758.63878, 949.31382, 0.02435],
    "classic-bench": [142.40398, 442.52671, 0.04724],
    "equipped-bench": [221.82209, 357.00377, 0.02937],
  },
};

export function ipfGl(total: number, bw: number, sex: Sex, event: GlEvent = "classic-pl") {
  if (bw < 35) return 0;
  const [a, b, c] = GL[sex][event];
  return (total * 100) / (a - b * Math.exp(-c * bw));
}

/** Rough interpretation bands for DOTS / Wilks style scores. */
export function scoreBand(points: number) {
  if (points >= 500) return "World class";
  if (points >= 400) return "Elite";
  if (points >= 325) return "Advanced";
  if (points >= 250) return "Intermediate";
  if (points >= 175) return "Novice";
  return "Beginner";
}

// ── Plate loading ───────────────────────────────────────
/** Standard kg plates found in Indian gyms (IWF colours). */
export const kgPlates = [
  { kg: 25, color: "#d62828", h: 1 },
  { kg: 20, color: "#1d4ed8", h: 1 },
  { kg: 15, color: "#eab308", h: 0.92 },
  { kg: 10, color: "#16a34a", h: 0.82 },
  { kg: 5, color: "#f5f5f4", h: 0.62 },
  { kg: 2.5, color: "#262626", h: 0.5 },
  { kg: 1.25, color: "#a3a3a3", h: 0.42 },
] as const;

export function platesPerSide(target: number, bar: number, collars: number, available: number[]) {
  let perSide = (target - bar - collars) / 2;
  if (perSide < 0) return { plates: [] as number[], loaded: bar + collars, remainder: target - bar - collars };
  const plates: number[] = [];
  const sorted = [...available].sort((a, b) => b - a);
  for (const p of sorted) {
    while (perSide + 1e-9 >= p) {
      plates.push(p);
      perSide -= p;
    }
  }
  const loaded = bar + collars + plates.reduce((s, p) => s + p, 0) * 2;
  return { plates, loaded, remainder: Math.round((target - loaded) * 100) / 100 };
}
