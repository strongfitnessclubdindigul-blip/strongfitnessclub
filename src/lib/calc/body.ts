/**
 * Body & nutrition maths in metric units, using Indian / Asian references
 * where they exist (Asian BMI cut-offs, ICMR-NIN protein guidance).
 */
import type { Sex } from "./strength";

// ── BMI (WHO Asia-Pacific / Indian consensus cut-offs) ──
export const bmiBands = [
  { max: 18.5, label: "Underweight", color: "#60a5fa", advice: "Focus on strength training and a calorie-surplus diet." },
  { max: 23, label: "Healthy", color: "#4ade80", advice: "You're in the healthy range for Indians. Keep training." },
  { max: 25, label: "Overweight", color: "#facc15", advice: "Cardio, strength and a clean diet will bring you into range." },
  { max: Infinity, label: "Obese", color: "#f87171", advice: "Start with guided, low-impact training and a structured diet." },
];
export const bmi = (kg: number, cm: number) => (cm > 0 ? kg / (cm / 100) ** 2 : 0);
export const bmiBand = (v: number) => bmiBands.find((b) => v < b.max)!;
/** Healthy weight range for a height, using the Asian 18.5–22.9 band. */
export const healthyRange = (cm: number) => ({ min: 18.5 * (cm / 100) ** 2, max: 22.9 * (cm / 100) ** 2 });

// ── Body fat (U.S. Navy circumference method, cm) ───────
export function navyBodyFat(sex: Sex, heightCm: number, neckCm: number, waistCm: number, hipCm = 0) {
  if (sex === "male") {
    if (waistCm <= neckCm) return 0;
    return 495 / (1.0324 - 0.19077 * Math.log10(waistCm - neckCm) + 0.15456 * Math.log10(heightCm)) - 450;
  }
  if (waistCm + hipCm <= neckCm) return 0;
  return 495 / (1.29579 - 0.35004 * Math.log10(waistCm + hipCm - neckCm) + 0.221 * Math.log10(heightCm)) - 450;
}

export function bodyFatCategory(sex: Sex, pct: number) {
  const cuts = sex === "male" ? [6, 14, 18, 25] : [14, 21, 25, 32];
  const names = ["Essential", "Athletic", "Fit", "Average", "High"];
  const i = cuts.findIndex((c) => pct < c);
  return names[i === -1 ? 4 : i];
}

// ── Energy (Mifflin–St Jeor) ────────────────────────────
export const activityLevels = [
  { id: "sedentary", label: "Sedentary", hint: "Desk job, little exercise", factor: 1.2 },
  { id: "light", label: "Light", hint: "1–3 workouts a week", factor: 1.375 },
  { id: "moderate", label: "Moderate", hint: "3–5 workouts a week", factor: 1.55 },
  { id: "active", label: "Active", hint: "6–7 workouts a week", factor: 1.725 },
  { id: "athlete", label: "Athlete", hint: "Twice a day / physical job", factor: 1.9 },
] as const;
export type ActivityId = (typeof activityLevels)[number]["id"];

/** Mifflin–St Jeor (1990) – the most accurate everyday BMR equation. */
export const bmr = (sex: Sex, kg: number, cm: number, age: number) => 10 * kg + 6.25 * cm - 5 * age + (sex === "male" ? 5 : -161);

/** Revised Harris–Benedict (Roza & Shizgal, 1984). */
export const bmrHarris = (sex: Sex, kg: number, cm: number, age: number) =>
  sex === "male" ? 88.362 + 13.397 * kg + 4.799 * cm - 5.677 * age : 447.593 + 9.247 * kg + 3.098 * cm - 4.33 * age;

export const KG_PER_LB = 0.45359237;
export const CM_PER_IN = 2.54;
export const tdee = (b: number, activity: ActivityId) => b * activityLevels.find((a) => a.id === activity)!.factor;
/** ~7,700 kcal per kg of body weight. */
export const dailyDelta = (kgPerWeek: number) => (kgPerWeek * 7700) / 7;

/** Approximate calories of everyday Indian foods (one typical serving). */
export const indianFoods = [
  { name: "Chapati", unit: "1 medium", kcal: 100 },
  { name: "Idli", unit: "1 piece", kcal: 60 },
  { name: "Plain dosa", unit: "1 medium", kcal: 130 },
  { name: "Cooked rice", unit: "1 cup", kcal: 200 },
  { name: "Banana", unit: "1 medium", kcal: 100 },
  { name: "Boiled egg", unit: "1 egg", kcal: 75 },
];

// ── Protein (ICMR-NIN baseline + training needs) ────────
export const proteinGoals = [
  { id: "rda", label: "Sedentary", gPerKg: 0.83, hint: "ICMR-NIN adult RDA" },
  { id: "fit", label: "General fitness", gPerKg: 1.2, hint: "Regular training" },
  { id: "cut", label: "Fat loss", gPerKg: 1.6, hint: "Protect muscle in a deficit" },
  { id: "bulk", label: "Muscle gain", gPerKg: 1.8, hint: "1.6–2.2 g/kg range" },
] as const;

/** Protein per common Indian serving (approximate). */
export const proteinFoods = [
  { name: "Paneer", unit: "100 g", g: 18, veg: true },
  { name: "Soya chunks", unit: "50 g dry", g: 26, veg: true },
  { name: "Chana (cooked)", unit: "1 cup", g: 15, veg: true },
  { name: "Dal (cooked)", unit: "1 katori", g: 8, veg: true },
  { name: "Curd", unit: "1 cup", g: 7, veg: true },
  { name: "Milk", unit: "1 glass", g: 8, veg: true },
  { name: "Egg", unit: "1 whole", g: 6, veg: false },
  { name: "Chicken breast", unit: "100 g", g: 31, veg: false },
  { name: "Fish", unit: "100 g", g: 22, veg: false },
  { name: "Whey protein", unit: "1 scoop", g: 24, veg: true },
];

// ── Macros ──────────────────────────────────────────────
export const macroSplits = [
  { id: "balanced", label: "Balanced (ICMR)", c: 50, p: 20, f: 30 },
  { id: "high-protein", label: "High protein", c: 40, p: 30, f: 30 },
  { id: "low-carb", label: "Low carb", c: 25, p: 40, f: 35 },
  { id: "keto", label: "Keto", c: 5, p: 25, f: 70 },
] as const;

export function macros(kcal: number, c: number, p: number, f: number) {
  return {
    carbs: (kcal * c) / 100 / 4,
    protein: (kcal * p) / 100 / 4,
    fat: (kcal * f) / 100 / 9,
  };
}

// ── Water (hot Indian climate adjustment) ───────────────
export function waterLitres(kg: number, workoutMin: number, hotClimate: boolean) {
  return (kg * 35 + (workoutMin / 30) * 500 + (hotClimate ? 500 : 0)) / 1000;
}

// ── Ideal weight formulas (height in cm) ────────────────
export function idealWeights(sex: Sex, cm: number) {
  const inchesOver5ft = Math.max(0, (cm - 152.4) / 2.54);
  const m = sex === "male";
  return [
    { name: "Devine", kg: (m ? 50 : 45.5) + 2.3 * inchesOver5ft },
    { name: "Robinson", kg: (m ? 52 : 49) + (m ? 1.9 : 1.7) * inchesOver5ft },
    { name: "Miller", kg: (m ? 56.2 : 53.1) + (m ? 1.41 : 1.36) * inchesOver5ft },
    { name: "Hamwi", kg: (m ? 48 : 45.5) + (m ? 2.7 : 2.2) * inchesOver5ft },
  ];
}
