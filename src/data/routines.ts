import type { Phase } from "./exercises/index";

export type RoutineStep = { slug: string; seconds: number; cue: string };
export type Routine = {
  id: string;
  title: string;
  short: string;
  phase: Phase;
  when: string;
  rest: number;
  steps: RoutineStep[];
};

/** Guided, timed routines built from the exercise library. */
export const routines: Routine[] = [
  {
    id: "full-body-warm-up",
    title: "Full-Body Warm-up",
    short: "Get the heart going and every joint moving.",
    phase: "warmup",
    when: "Before any workout",
    rest: 10,
    steps: [
      { slug: "rope-jumping", seconds: 45, cue: "Light, quick hops. Stay on the balls of your feet." },
      { slug: "arm-circles", seconds: 30, cue: "Small circles growing bigger. Switch direction halfway." },
      { slug: "hip-circles-prone", seconds: 30, cue: "Slow, controlled circles. Both sides." },
      { slug: "bodyweight-squat", seconds: 40, cue: "Sit back, chest up, knees track over toes." },
      { slug: "bodyweight-walking-lunge", seconds: 40, cue: "Long steps, back knee kisses the floor." },
      { slug: "mountain-climbers", seconds: 30, cue: "Hips low, drive the knees fast." },
      { slug: "star-jump", seconds: 30, cue: "Explode up, land softly." },
    ],
  },
  {
    id: "upper-body-warm-up",
    title: "Upper-Body Warm-up",
    short: "Shoulders, elbows and wrists ready for push & pull day.",
    phase: "warmup",
    when: "Before chest, back, shoulder or arm day",
    rest: 10,
    steps: [
      { slug: "arm-circles", seconds: 30, cue: "Forward then backward." },
      { slug: "elbow-circles", seconds: 30, cue: "Slow and smooth." },
      { slug: "wrist-circles", seconds: 30, cue: "Both directions." },
      { slug: "shoulder-stretch", seconds: 30, cue: "Gentle pull, no pain. Switch arms halfway." },
      { slug: "cat-stretch", seconds: 30, cue: "Round and arch the spine with your breath." },
      { slug: "pushups", seconds: 30, cue: "Easy pace, full range." },
    ],
  },
  {
    id: "lower-body-warm-up",
    title: "Lower-Body Warm-up",
    short: "Hips, knees and ankles primed for leg day.",
    phase: "warmup",
    when: "Before squats, deadlifts or running",
    rest: 10,
    steps: [
      { slug: "rope-jumping", seconds: 45, cue: "Easy rhythm." },
      { slug: "hip-circles-prone", seconds: 30, cue: "Open the hips." },
      { slug: "ankle-circles", seconds: 30, cue: "Each ankle, both directions." },
      { slug: "bodyweight-squat", seconds: 40, cue: "Go as deep as comfortable." },
      { slug: "bodyweight-walking-lunge", seconds: 40, cue: "Stay tall." },
      { slug: "kneeling-hip-flexor", seconds: 30, cue: "Squeeze the glute of the back leg." },
    ],
  },
  {
    id: "cool-down-stretch",
    title: "Cool-down Stretch",
    short: "Bring the heart rate down and lengthen tired muscles.",
    phase: "cooldown",
    when: "Right after your workout",
    rest: 5,
    steps: [
      { slug: "side-neck-stretch", seconds: 30, cue: "Breathe slowly. Switch sides halfway." },
      { slug: "shoulder-stretch", seconds: 30, cue: "Relax the shoulder down." },
      { slug: "upper-back-stretch", seconds: 30, cue: "Round the upper back." },
      { slug: "overhead-triceps", seconds: 30, cue: "Switch arms halfway." },
      { slug: "quad-stretch", seconds: 30, cue: "Knees together, hips forward." },
      { slug: "hamstring-stretch", seconds: 30, cue: "Hinge from the hips, back flat." },
      { slug: "calf-stretch-hands-against-wall", seconds: 30, cue: "Heel stays down." },
      { slug: "kneeling-hip-flexor", seconds: 30, cue: "Tuck the pelvis." },
      { slug: "child-s-pose", seconds: 45, cue: "Let everything go. Deep breaths." },
    ],
  },
  {
    id: "relax-and-recover",
    title: "Relax & Recover",
    short: "Foam rolling and gentle holds for sore, tight muscles.",
    phase: "relax",
    when: "Rest days or after a hard session",
    rest: 5,
    steps: [
      { slug: "calves-smr", seconds: 45, cue: "Roll slowly; pause on tight spots." },
      { slug: "hamstring-smr", seconds: 45, cue: "Slow passes, knee to hip." },
      { slug: "quadriceps-smr", seconds: 45, cue: "Face down, roll hip to knee." },
      { slug: "iliotibial-tract-smr", seconds: 45, cue: "Outer thigh. Go easy, it can be tender." },
      { slug: "lower-back-smr", seconds: 40, cue: "Gentle pressure only." },
      { slug: "child-s-pose", seconds: 60, cue: "Long, slow breaths into your back." },
      { slug: "knee-across-the-body", seconds: 45, cue: "Let the knee fall across. Both sides." },
    ],
  },
  {
    id: "desk-relief",
    title: "Desk-Job Neck & Back Relief",
    short: "Undo hours of sitting and phone use in 5 minutes.",
    phase: "relax",
    when: "Any time, even at the office",
    rest: 5,
    steps: [
      { slug: "chin-to-chest-stretch", seconds: 30, cue: "Let the head hang heavy." },
      { slug: "side-neck-stretch", seconds: 40, cue: "Ear towards shoulder, both sides." },
      { slug: "shoulder-stretch", seconds: 30, cue: "Relax the jaw." },
      { slug: "upper-back-stretch", seconds: 30, cue: "Push the hands away." },
      { slug: "cat-stretch", seconds: 40, cue: "Move with your breath." },
      { slug: "child-s-pose", seconds: 45, cue: "Sink the hips back." },
      { slug: "wrist-circles", seconds: 30, cue: "Release typing tension." },
    ],
  },
];

export const findRoutine = (id: string) => routines.find((r) => r.id === id);
export const routineSeconds = (r: Routine) => r.steps.reduce((s, x) => s + x.seconds, 0) + r.rest * (r.steps.length - 1);
