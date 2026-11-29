import type { Metadata } from "next";
import { gym } from "@/data/gym";

/**
 * Central SEO helpers. Every page builds its metadata through `pageMeta` so
 * title, description, canonical, Open Graph and Twitter tags always agree.
 *
 * The site URL comes from NEXT_PUBLIC_SITE_URL (set it in Vercel to the real
 * domain). Titles are kept under ~60 characters before the brand suffix and
 * descriptions under ~160 so they are not cut off in search results.
 */
export const siteUrl = gym.url.replace(/\/$/, "");
export const absolute = (path = "/") => (path.startsWith("http") ? path : `${siteUrl}${path.startsWith("/") ? "" : "/"}${path}`);

const defaultImage = { url: "/opengraph-image.jpg", width: 1200, height: 630, alt: `${gym.name}, unisex gym in Dindigul` };

export function pageMeta({
  title,
  description,
  path,
  image,
  type = "website",
  absoluteTitle = false,
}: {
  title: string;
  description: string;
  path: string;
  image?: { url: string; width?: number; height?: number; alt: string };
  type?: "website" | "article";
  /** Skip the "| Strong Fitness Club" template (used by the home page). */
  absoluteTitle?: boolean;
}): Metadata {
  const img = image ?? defaultImage;
  const fullTitle = absoluteTitle ? title : `${title} | ${gym.name}`;
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type,
      locale: "en_IN",
      siteName: gym.name,
      url: path,
      title: fullTitle,
      description,
      images: [img],
    },
    twitter: { card: "summary_large_image", title: fullTitle, description, images: [img.url] },
  };
}

/* ───────────────────────── Structured data (JSON-LD) ───────────────────────── */

export type Crumb = { name: string; href?: string };

export const breadcrumbLd = (crumbs: Crumb[]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: crumbs.map((c, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: c.name,
    ...(c.href ? { item: absolute(c.href) } : {}),
  })),
});

export const gymId = `${siteUrl}/#gym`;
export const websiteId = `${siteUrl}/#website`;

/**
 * HealthClub (a LocalBusiness subtype) built only from confirmed facts.
 * Phone, email and social links are left out while they are placeholders:
 * wrong contact data in structured data is worse than none.
 */
export function gymLd() {
  const confirmed = !gym.contactIsPlaceholder;
  return {
    "@context": "https://schema.org",
    "@type": "HealthClub",
    "@id": gymId,
    name: gym.name,
    description: gym.description,
    url: siteUrl,
    logo: absolute("/images/logo-neon.jpg"),
    image: [absolute("/images/gym-interior-1.webp"), absolute("/images/gym-interior-2.webp")],
    ...(confirmed ? { telephone: gym.phone.replace(/\s/g, ""), email: gym.email, sameAs: Object.values(gym.social) } : {}),
    priceRange: "₹1,499–₹11,999",
    currenciesAccepted: "INR",
    paymentAccepted: "Cash, Credit Card, Debit Card, UPI",
    isAccessibleForFree: false,
    address: {
      "@type": "PostalAddress",
      streetAddress: `${gym.address.line1}, ${gym.address.line2}`,
      addressLocality: gym.address.city,
      addressRegion: gym.address.state,
      postalCode: gym.address.pincode,
      addressCountry: gym.address.country,
    },
    hasMap: gym.mapLink,
    areaServed: { "@type": "City", name: "Dindigul" },
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
        opens: gym.hours.opens24,
        closes: gym.hours.closes24,
      },
    ],
  };
}

export const websiteLd = () => ({
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": websiteId,
  url: siteUrl,
  name: gym.name,
  inLanguage: "en-IN",
  publisher: { "@id": gymId },
});
