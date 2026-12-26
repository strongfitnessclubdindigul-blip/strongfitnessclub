import type { MetadataRoute } from "next";
import { calculators } from "@/data/calculators";
import { exercises } from "@/data/exercises/list";
import { lifts } from "@/lib/calc/strength";
import { routines } from "@/data/routines";
import { absolute, defaultImage } from "@/lib/seo";

/** Date the public content last really changed. Update it with content edits; Google ignores dates that always say "today". */
const updated = "2026-12-26";

/** Every indexable URL. Exercise pages include their photos for Google Images. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: absolute("/"), lastModified: updated, changeFrequency: "weekly", priority: 1, images: [absolute(defaultImage.url), absolute("/images/gym-interior-1.webp"), absolute("/images/gym-interior-2.webp")] },
    { url: absolute("/calculators"), lastModified: updated, changeFrequency: "monthly", priority: 0.8 },
    ...calculators.map((c) => ({ url: absolute(`/calculators/${c.slug}`), changeFrequency: "monthly" as const, priority: c.popular ? 0.7 : 0.6 })),
    { url: absolute("/exercises"), changeFrequency: "monthly", priority: 0.8 },
    ...exercises.map((e) => ({
      url: absolute(`/exercises/${e.slug}`),
      changeFrequency: "yearly" as const,
      priority: e.featured ? 0.6 : 0.4,
      images: e.images.map((i) => absolute(i)),
    })),
    { url: absolute("/routines"), lastModified: updated, changeFrequency: "monthly", priority: 0.7 },
    ...routines.map((r) => ({ url: absolute(`/routines/${r.id}`), changeFrequency: "monthly" as const, priority: 0.6 })),
    { url: absolute("/strength-standards"), changeFrequency: "monthly", priority: 0.6 },
    ...Object.keys(lifts).map((l) => ({ url: absolute(`/strength-standards/${l}`), changeFrequency: "yearly" as const, priority: 0.5 })),
    { url: absolute("/terms"), changeFrequency: "yearly", priority: 0.2 },
    { url: absolute("/privacy"), changeFrequency: "yearly", priority: 0.2 },
  ];
}
