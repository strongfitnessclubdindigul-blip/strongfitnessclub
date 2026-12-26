/**
 * Single source of truth for all gym content shown on the website.
 * Later the Admin panel will store these values in the database;
 * until then, edit this file.
 *
 * ⚠️ PLACEHOLDERS: trainer names are dummy values.
 * Replace them before going live.
 *
 * Imagery policy: only the gym's own logo and photos (public/images).
 * Everything else is drawn in code (src/components/Icon.tsx, graphics).
 */

/**
 * The live site is served from www; the bare domain redirects there. Canonicals,
 * sitemap and share links must name the final address, so the bare domain is
 * corrected even if NEXT_PUBLIC_SITE_URL was set without www.
 */
const liveUrl = "https://www.strongfitnessclub.in";
const siteAddress = (process.env.NEXT_PUBLIC_SITE_URL || liveUrl).replace(/\/$/, "").replace(/^https?:\/\/strongfitnessclub\.in$/, liveUrl);

export const gym = {
  name: "Strong Fitness Club",
  shortName: "Strong Fitness",
  tagline: "Unisex Gym • Dindigul",
  description:
    "Strong Fitness Club is a spacious unisex gym in R.M Colony, Dindigul. Open Monday to Saturday 5:30–10 AM and 4–9 PM, and Sunday 7–10 AM, with modern strength and cardio equipment, personal trainers, free diet plans and weekly body checkups.",
  url: siteAddress,

  phone: "+91 86672 72846",
  phoneHref: "tel:+918667272846",
  whatsapp: "918667272846",
  email: "strongfitnessclubdindigul@gmail.com",
  // Phone, email and social links are real, so they go into the structured data (JSON-LD).
  contactIsPlaceholder: false,

  address: {
    line1: "R.M Colony, 1st Cross",
    line2: "80 Feet Road, Settinaickenpatti",
    city: "Dindigul",
    state: "Tamil Nadu",
    pincode: "624001",
    country: "IN",
  },
  mapEmbed:
    "https://www.google.com/maps?q=Strong+Fitness+Club,+1st+Cross,+R.M+Colony,+80+Feet+Road,+Settinaickenpatti,+Dindigul+624001&output=embed",
  mapLink:
    "https://www.google.com/maps/search/?api=1&query=Strong+Fitness+Club+1st+Cross+R.M+Colony+80+Feet+Road+Settinaickenpatti+Dindigul+624001",

  /** Opening hours. `short` is for tight spaces, `lines` for lists. */
  hours: {
    short: "Mon–Sat 5:30–10 AM & 4–9 PM · Sun 7–10 AM",
    lines: [
      { days: "Monday – Saturday", time: "5:30 AM – 10:00 AM, 4:00 PM – 9:00 PM" },
      { days: "Sunday", time: "7:00 AM – 10:00 AM" },
    ],
    // For structured data (24-hour clock)
    spec: [
      { days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], opens: "05:30", closes: "10:00" },
      { days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], opens: "16:00", closes: "21:00" },
      { days: ["Sunday"], opens: "07:00", closes: "10:00" },
    ],
    note: "Open all 7 days. Sunday mornings only.",
  },
  batches: [
    { name: "Morning", time: "5:30 AM – 10:00 AM" },
    { name: "Evening", time: "4:00 PM – 9:00 PM" },
    { name: "Sunday", time: "7:00 AM – 10:00 AM" },
  ],

  // ⚠️ DUMMY SOCIAL LINKS – replace before launch
  // Add facebook / youtube here later; the footer shows whatever is listed.
  social: {
    instagram: "https://www.instagram.com/strongfitnessclub_dgl/",
  } as Partial<Record<"instagram" | "facebook" | "youtube", string>>,
} as const;

/** The gym's own assets only. */
export const images = {
  logo: "/images/logo-neon.jpg",
  floor: "/images/gym-interior-2.webp",
  strength: "/images/gym-interior-1.webp",
};

export const stats = [
  { value: "7", label: "Days open" },
  { value: "₹1,000", label: "Per month*" },
];

/** What every membership includes – kept short for scanning. */
export const included = [
  { icon: "apple", title: "Diet plan", text: "Built on the food you already eat." },
  { icon: "clipboard", title: "Workout chart", text: "Your own plan, updated monthly." },
  { icon: "scale", title: "Weekly checkup", text: "Weight, BMI & body-fat every week." },
  { icon: "whatsapp", title: "WhatsApp reports", text: "Your progress, sent to your phone." },
];

export const programs = [
  { icon: "flame", title: "Weight Loss", text: "Burn fat with cardio, circuits and a smart diet." },
  { icon: "muscle", title: "Weight Gain", text: "Build healthy mass with strength and protein." },
  { icon: "barbell", title: "Strength", text: "Squat, bench, deadlift with coached form." },
  { icon: "trophy", title: "Powerlifting", text: "Meet-style squat, bench and deadlift training to lift your heaviest." },
  { icon: "rope", title: "CrossFit", text: "Ropes, kettlebells and full-body conditioning." },
  { icon: "target", title: "Core Fitness", text: "Better posture, balance and a stronger back." },
  { icon: "bike", title: "Cardio", text: "Treadmills, spin and air bikes for stamina." },
  { icon: "bolt", title: "Functional", text: "Mobility, agility and everyday strength." },
  { icon: "stopwatch", title: "HIIT", text: "Short, intense intervals that torch calories." },
  { icon: "trophy", title: "Bodybuilding", text: "Hypertrophy splits for serious physique goals." },
  { icon: "female", title: "Women's Fitness", text: "Toning, strength, PCOD & post-pregnancy care." },
  { icon: "sprout", title: "Beginners", text: "Guided basics and a gentle start." },
];

export const facilities = [
  "Cardio zone",
  "Strength machines",
  "Free weights",
  "Power racks",
  "Functional area",
  "Full-length mirrors",
  "Rubber flooring",
  "Spacious hall",
];

export type Plan = {
  id: string;
  name: string;
  price: number;
  months: number;
  period: string;
  featured?: boolean;
  badge?: string;
  save?: string;
};

export const plans: Plan[] = [
  { id: "monthly", name: "Monthly", price: 1499, months: 1, period: "1 month" },
  { id: "quarterly", name: "Quarterly", price: 3999, months: 3, period: "3 months", save: "Save ₹498" },
  { id: "half-yearly", name: "Half-Yearly", price: 6999, months: 6, period: "6 months", save: "Save ₹1,995" },
  { id: "annual", name: "Annual", price: 11999, months: 12, period: "12 months", featured: true, badge: "Best value", save: "Save ₹5,989" },
];

export const planIncludes = ["Full gym access", "Personal diet plan", "Workout chart", "Weekly body checkup"];

export const personalTraining = {
  name: "Personal Training",
  price: 4500,
  /** Regular price before the offer */
  regularPrice: 5000,
  includesGym: true,
  period: "per month",
  text: "One-on-one coaching every session and a fully customised plan. Gym membership included.",
};

export const progressSteps = [
  { title: "Assess", text: "Height, weight, BMI & health on day one." },
  { title: "Plan", text: "Diet + workout chart sent to WhatsApp." },
  { title: "Check", text: "Body re-measured every week." },
  { title: "Celebrate", text: "Weekly cards, monthly reports." },
];

/** Placeholder coaching roles – replace with real trainer names & photos. */
export const trainers: {
  initials: string;
  role: string;
  focus: string;
  photo?: string;
  look: { skin: string; hair: string; shirt: string; style: "short" | "buzz" | "ponytail" | "curly"; beard?: boolean };
}[] = [
  // look = drawn portrait used until a real photo is added (set photo: "/images/coaches/head-coach.webp")
  { initials: "HC", role: "Head Coach", focus: "Strength & bodybuilding", look: { skin: "#8a5a3c", hair: "#1a1410", shirt: "#ffc72c", style: "short", beard: true } },
  { initials: "WC", role: "Women's Coach", focus: "Toning, core & mobility", look: { skin: "#a86f4c", hair: "#16100c", shirt: "#f4f3ef", style: "ponytail" } },
  { initials: "SC", role: "Strength Coach", focus: "Powerlifting & weight gain", look: { skin: "#6e452d", hair: "#120e0b", shirt: "#2e2e2e", style: "buzz", beard: true } },
  { initials: "CC", role: "Conditioning Coach", focus: "CrossFit, HIIT & fat loss", look: { skin: "#94603f", hair: "#1c1612", shirt: "#ffc72c", style: "curly" } },
];

const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export const faqs = [
  {
    q: "How much does gym membership cost in Dindigul at Strong Fitness Club?",
    a: `Membership is ${plans.map((p) => `${rupees(p.price)} for ${p.period}`).join(", ")}. The annual plan works out to about ₹1,000 a month. Every plan includes full gym access, a personal diet plan, a workout chart and a weekly body checkup.`,
  },
  {
    q: "Where is Strong Fitness Club located?",
    a: `${gym.name} is at ${gym.address.line1}, ${gym.address.line2}, ${gym.address.city}, ${gym.address.state} ${gym.address.pincode}. Call or WhatsApp ${gym.phone} for directions.`,
  },
  {
    q: "What are the gym timings?",
    a: "Monday to Saturday: 5:30 AM to 10:00 AM and 4:00 PM to 9:00 PM. Sunday: 7:00 AM to 10:00 AM.",
  },
  {
    q: "Is the diet plan really free?",
    a: "Yes. Every member gets a personalised diet plan and workout chart at no extra cost, sent to your WhatsApp.",
  },
  {
    q: "Do you offer personal training?",
    a: `Yes. One-on-one personal training is ${rupees(personalTraining.price)} per month on offer (regular price ${rupees(personalTraining.regularPrice)}), and gym membership is included.`,
  },
  {
    q: "Is this gym for both men and women?",
    a: "Yes, Strong Fitness Club is a unisex gym with dedicated programs for women's fitness.",
  },
  {
    q: "I am a complete beginner. Can I join?",
    a: "Absolutely. Our trainers will start you on a beginner program with machine orientation and correct form.",
  },
  {
    q: "What is the minimum age to join?",
    a: "The minimum age is 14 years. Members below 18 need parent consent at the time of admission.",
  },
  {
    q: "Can I get a refund or transfer my membership?",
    a: "Fees once paid are non-refundable and memberships are non-transferable. Missed days are extended only for valid medical reasons with proof.",
  },
  {
    q: "How do I pay?",
    a: "You can pay by Cash, Card or UPI at the gym. Renewal reminders with our UPI and bank details are sent to your WhatsApp and email.",
  },
  {
    q: "What should I bring?",
    a: "Sports shoes and gym wear are mandatory. Please bring a towel and a water bottle.",
  },
];

/** Terms & Conditions – copied from the gym's admission form. */
export const terms = [
  { title: "Membership is non-transferable", text: "Members cannot transfer their membership to another person." },
  { title: "Proper attire & essentials required", text: "Sports shoes and gym wear are mandatory. Members must bring a towel and water bottle." },
  { title: "Use equipment responsibly", text: "Members must handle gym equipment carefully. Any damages caused due to misuse may be chargeable." },
  { title: "Timings must be followed", text: "Members must strictly adhere to their time slots." },
  { title: "Cleanliness and hygiene", text: "Use a towel, sanitise equipment after use, and maintain personal hygiene." },
  { title: "Personal belongings", text: "The gym is not responsible for lost or stolen items." },
  { title: "Trainer instructions", text: "Follow your trainer's guidance to avoid injury." },
  { title: "Medical fitness", text: "Members should consult a doctor before starting workouts. The gym is not responsible for any health issues." },
  { title: "Zero tolerance for misconduct", text: "Misbehaviour with staff or other members will lead to termination of membership." },
  { title: "Fees & refunds", text: "Fees once paid are non-refundable under any circumstances." },
  { title: "Mobile phone usage", text: "Avoid talking loudly or taking video calls inside the gym." },
  { title: "No outside trainers", text: "Only in-house certified trainers are allowed to train clients inside the gym." },
  { title: "Payment deadline", text: "Monthly or package fees must be paid on or before the due date." },
  { title: "Leave policy", text: "Missed days or holidays will not be extended unless under a valid medical reason (with proof)." },
  { title: "Age restriction", text: "Minimum age for gym admission is 14 years. Members below 18 should have parent consent." },
];

/** The first three render before the Calculators menu in the navbar. */
export const navLinks = [
  { href: "/exercises", label: "Exercises" },
  { href: "/#programs", label: "Programs" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/#gym", label: "The Gym" },
  { href: "/#contact", label: "Contact" },
];

export const formatINR = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

export const whatsappLink = (text?: string) =>
  `https://wa.me/${gym.whatsapp}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
