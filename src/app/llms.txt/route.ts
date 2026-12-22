import { calculators } from "@/data/calculators";
import { faqs, formatINR, gym, personalTraining, planIncludes, plans, programs } from "@/data/gym";
import { routines } from "@/data/routines";
import { absolute } from "@/lib/seo";

/**
 * /llms.txt – a plain-Markdown summary of the site for AI assistants
 * (https://llmstxt.org). Built from the same data as the pages, so it never
 * drifts from what visitors see. Prerendered at build time.
 */
export function GET() {
  const a = gym.address;
  const lines = [
    `# ${gym.name}`,
    "",
    `> Unisex gym at ${a.line1}, ${a.line2}, ${a.city}, ${a.state} ${a.pincode}, India. Open ${gym.hours.lines.map((h) => `${h.days} ${h.time}`).join("; ")}. Every membership includes a personal diet plan, a workout chart and a weekly body check.`,
    "",
    "## Key facts",
    `- Location: ${a.line1}, ${a.line2}, ${a.city} ${a.pincode} (map: ${gym.mapLink})`,
    `- Hours: ${gym.hours.lines.map((h) => `${h.days} ${h.time}`).join("; ")}. Batches: ${gym.batches.map((b) => `${b.name} ${b.time}`).join("; ")}`,
    `- Membership: ${plans.map((p) => `${p.name} ${formatINR(p.price)}`).join(", ")}. ${personalTraining.name} ${formatINR(personalTraining.price)} per month (offer; regular ${formatINR(personalTraining.regularPrice)}), gym membership included.`,
    `- Included with every plan: ${planIncludes.join(", ")}`,
    `- Programs: ${programs.map((p) => p.title).join(", ")}`,
    "- Minimum age 14; under 18 needs parent consent. Payment by cash, card or UPI.",
    "",
    "## Pages",
    `- [Home: plans, programs, hours, contact](${absolute("/")})`,
    `- [Fitness calculators (kg, Indian standards)](${absolute("/calculators")})`,
    `- [Exercise library with muscle map](${absolute("/exercises")})`,
    `- [Guided warm-up, cool-down and recovery routines](${absolute("/routines")})`,
    `- [Strength standards by bodyweight](${absolute("/strength-standards")})`,
    `- [Membership terms](${absolute("/terms")})`,
    `- [Privacy policy](${absolute("/privacy")})`,
    "",
    "## Calculators",
    ...calculators.map((c) => `- [${c.title}](${absolute(`/calculators/${c.slug}`)}): ${c.short}`),
    "",
    "## Routines",
    ...routines.map((r) => `- [${r.title}](${absolute(`/routines/${r.id}`)}): ${r.short}`),
    "",
    "## FAQ",
    ...faqs.flatMap((f) => [`### ${f.q}`, f.a, ""]),
  ];
  return new Response(lines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
