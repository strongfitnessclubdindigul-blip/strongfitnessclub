/** Muscle groups shown on the body map, with friendly names and advanced sub-targets. */
export const muscles: Record<string, { label: string; targets?: string[] }> = {
  chest: { label: "Chest", targets: ["Upper chest", "Mid chest", "Lower chest"] },
  deltoids: { label: "Shoulders", targets: ["Front delts", "Side delts", "Rear delts"] },
  biceps: { label: "Biceps" },
  triceps: { label: "Triceps" },
  forearm: { label: "Forearms" },
  abs: { label: "Abs", targets: ["Upper abs", "Lower abs", "Obliques"] },
  obliques: { label: "Obliques" },
  quadriceps: { label: "Quads" },
  hamstring: { label: "Hamstrings" },
  gluteal: { label: "Glutes" },
  calves: { label: "Calves" },
  adductors: { label: "Inner thighs" },
  trapezius: { label: "Traps" },
  "upper-back": { label: "Upper back & lats", targets: ["Lats", "Mid back"] },
  "lower-back": { label: "Lower back" },
  neck: { label: "Neck" },
};

/** Body-map parts that are not selectable muscles. */
export const nonMuscle = new Set(["head", "hands", "feet", "knees", "ankles", "tibialis"]);

export const jointsList = [
  { id: "neck", label: "Neck" },
  { id: "shoulder", label: "Shoulder" },
  { id: "elbow", label: "Elbow" },
  { id: "wrist", label: "Wrist" },
  { id: "lower-back", label: "Lower back" },
  { id: "hip", label: "Hip" },
  { id: "knee", label: "Knee" },
  { id: "ankle", label: "Ankle" },
] as const;
export type JointId = (typeof jointsList)[number]["id"];

export const levelLabel = { beginner: "Beginner", intermediate: "Intermediate", expert: "Advanced" } as const;

/** Workout session phases. */
export const phaseMeta = {
  warmup: { label: "Warm-up", short: "Warm-up", text: "Raise your heart rate and loosen joints before training." },
  cooldown: { label: "Cool-down", short: "Cool-down", text: "Slow stretches to bring the heart rate down after training." },
  relax: { label: "Relax & recovery", short: "Relax", text: "Foam rolling and gentle holds to release tight muscles." },
} as const;

export const muscleLabel = (slug: string) => muscles[slug]?.label ?? slug;
