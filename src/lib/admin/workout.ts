import type { WorkoutDay, WorkoutLevel, WorkoutPeriod } from "../db/schema";
import { addDays, daysBetween } from "./util";

/** Workout plan helpers (safe for client and server). */
export const levelLabel: Record<WorkoutLevel, string> = { basic: "Basic", intermediate: "Intermediate", advanced: "Advanced" };
export const periodLabel: Record<WorkoutPeriod, string> = { weekly: "Weekly", monthly: "Monthly (4 weeks)" };
export const dayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const muscleNames = ["Chest", "Back", "Shoulders", "Biceps", "Triceps", "Forearms", "Core", "Quads", "Hamstrings", "Glutes", "Calves", "Full body", "Cardio", "Mobility"];
export const daysIn = (p: WorkoutPeriod) => (p === "monthly" ? 28 : 7);

export const isRest = (d: WorkoutDay | undefined) => !d || (!d.work && !d.muscles.length);

/** Monday = 0 */
const weekday = (iso: string) => (new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7;

/** Which entry of the plan belongs to a date. A monthly plan starts again after its four weeks. */
export function planDay(p: { period: WorkoutPeriod; startDate: string }, iso: string) {
  const day = weekday(iso);
  if (p.period === "weekly") return { week: 0, day, index: day };
  const monday = addDays(p.startDate, -weekday(p.startDate));
  const weeks = Math.max(0, Math.floor(daysBetween(monday, iso) / 7));
  return { week: weeks % 4, day, index: (weeks % 4) * 7 + day };
}

/** One week as plain text for WhatsApp. */
export const weekText = (days: WorkoutDay[]) =>
  days
    .slice(0, 7)
    .map((d, i) => (isRest(d) ? `*${dayNames[i]}*: Rest` : `*${dayNames[i]}*${d.muscles.length ? `: ${d.muscles.join(", ")}` : ""}${d.work ? `\n${d.work}` : ""}`))
    .join("\n\n");
