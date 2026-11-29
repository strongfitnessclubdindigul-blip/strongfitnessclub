/** Registry of every calculator. Drives the nav menu, hub page, routes and SEO. */
export const calcCategories = ["Strength", "Powerlifting", "Nutrition", "Body"] as const;
export type CalcCategory = (typeof calcCategories)[number];

export type CalcMeta = {
  slug: string;
  title: string;
  short: string;
  description: string;
  category: CalcCategory;
  icon: string;
  popular?: boolean;
};

export const calculators: CalcMeta[] = [
  // Strength
  { slug: "one-rep-max", title: "One Rep Max", short: "Estimate your 1RM and training loads", description: "Estimate your one-rep max from any set, with training zones and a rep-max chart in kg.", category: "Strength", icon: "barbell", popular: true },
  { slug: "strength-level", title: "Strength Level", short: "How strong are you for your weight?", description: "Rank your squat, bench, deadlift, press or row from Beginner to Elite for your bodyweight.", category: "Strength", icon: "trophy", popular: true },
  { slug: "bench-press", title: "Bench Press", short: "A simple bench press checker", description: "A simple bench press strength checker with your estimated max and next goal.", category: "Strength", icon: "dumbbell" },
  { slug: "strength-symmetry", title: "Strength Symmetry", short: "Find your strongest & weakest lifts", description: "Compare five lifts side by side and find your strongest and weakest areas.", category: "Strength", icon: "target" },
  { slug: "plate-calculator", title: "Plate Calculator", short: "Which plates go on the bar?", description: "Tells you exactly which kg plates to load on each side of the barbell.", category: "Strength", icon: "kettlebell" },
  // Powerlifting
  { slug: "powerlifting", title: "Powerlifting Total", short: "Total, DOTS, Wilks & IPF GL in one go", description: "Enter squat, bench and deadlift to get your total plus DOTS, Wilks and IPF GL points.", category: "Powerlifting", icon: "trophy" },
  { slug: "dots", title: "DOTS Score", short: "Compare lifters across bodyweights", description: "Calculate your DOTS score to compare strength fairly across bodyweights.", category: "Powerlifting", icon: "bolt" },
  { slug: "wilks", title: "Wilks Score", short: "The classic powerlifting coefficient", description: "Calculate your Wilks score, the classic coefficient for comparing powerlifters.", category: "Powerlifting", icon: "bolt" },
  { slug: "ipf-gl", title: "IPF GL Points", short: "Official IPF Goodlift points", description: "Calculate IPF GL (Goodlift) points for classic or equipped powerlifting and bench.", category: "Powerlifting", icon: "bolt" },
  // Nutrition
  { slug: "calorie", title: "Calorie Calculator", short: "Daily calories to lose, keep or gain", description: "Find your daily calorie target with Indian food equivalents like chapati and idli.", category: "Nutrition", icon: "flame", popular: true },
  { slug: "macro", title: "Macro Calculator", short: "Split calories into protein, carbs, fat", description: "Turn your calories into protein, carb and fat targets per day and per meal.", category: "Nutrition", icon: "apple", popular: true },
  { slug: "protein", title: "Protein Calculator", short: "Daily protein with Indian foods", description: "Daily protein needs based on ICMR-NIN guidance, shown in paneer, dal, eggs and more.", category: "Nutrition", icon: "muscle" },
  { slug: "water", title: "Water Intake", short: "How much water in our climate?", description: "Daily water needs adjusted for your training and India's hot climate.", category: "Nutrition", icon: "stopwatch" },
  // Body
  { slug: "bmi", title: "BMI Calculator", short: "Asian / Indian BMI ranges", description: "Body Mass Index using the Asian-Indian cut-offs (healthy 18.5 – 22.9).", category: "Body", icon: "scale", popular: true },
  { slug: "body-fat", title: "Body Fat", short: "Estimate body fat with a tape", description: "Estimate body-fat % with the U.S. Navy tape method in centimetres.", category: "Body", icon: "target" },
  { slug: "ideal-weight", title: "Ideal Weight", short: "Your healthy weight range", description: "Your healthy weight range for Indians, compared with four classic formulas.", category: "Body", icon: "sprout" },
];

export const findCalc = (slug: string) => calculators.find((c) => c.slug === slug);
export const calcsByCategory = calcCategories.map((cat) => ({ category: cat, items: calculators.filter((c) => c.category === cat) }));
