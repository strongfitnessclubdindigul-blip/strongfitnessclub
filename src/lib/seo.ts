import type { Metadata } from "next";
import { facilities, gym, personalTraining, plans, programs } from "@/data/gym";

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

/** Share card for WhatsApp, Facebook, Instagram, X and LinkedIn (1200 × 630). */
export const defaultImage = {
  url: "/og-strong-fitness-club-dindigul.jpg",
  width: 1200,
  height: 630,
  type: "image/jpeg",
  alt: `${gym.name}, unisex gym in Dindigul: expert coaches, free diet plan and weekly body checkups. 1-year offer ₹11,999.`,
};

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
  image?: { url: string; width?: number; height?: number; type?: string; alt: string };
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
    twitter: { card: "summary_large_image", title: fullTitle, description, images: [{ url: img.url, alt: img.alt }] },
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
    slogan: "Get stronger. See it every week.",
    logo: { "@type": "ImageObject", url: absolute("/images/logo-neon.jpg"), width: 1024, height: 1024 },
    image: [absolute(defaultImage.url), absolute("/images/gym-interior-1.webp"), absolute("/images/gym-interior-2.webp")],
    telephone: gym.phone.replace(/\s/g, ""),
    email: gym.email,
    ...(confirmed ? { sameAs: Object.values(gym.social) } : {}),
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
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer service",
      telephone: gym.phone.replace(/\s/g, ""),
      email: gym.email,
      areaServed: "IN",
    },
    amenityFeature: facilities.map((name) => ({ "@type": "LocationFeatureSpecification", name, value: true })),
    knowsAbout: programs.map((p) => p.title),
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Membership plans",
      itemListElement: [
        ...plans.map((p) => offerLd(`${p.name} gym membership (${p.period})`, p.price, "Full gym access, personal diet plan, workout chart and weekly body checkup.")),
        offerLd(`${personalTraining.name} (${personalTraining.period})`, personalTraining.price, personalTraining.text),
      ],
    },
    openingHoursSpecification: gym.hours.spec.map((h) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: h.days, opens: h.opens, closes: h.closes })),
  };
}

function offerLd(name: string, price: number, description: string) {
  return {
    "@type": "Offer",
    name,
    price,
    priceCurrency: "INR",
    availability: "https://schema.org/InStock",
    url: absolute("/#pricing"),
    itemOffered: { "@type": "Service", name, description, provider: { "@id": gymId } },
  };
}

/** Describes one page and ties it to the site and the gym. */
export const webPageLd = ({ path, name, description, type = "WebPage" }: { path: string; name: string; description: string; type?: "WebPage" | "CollectionPage" }) => ({
  "@context": "https://schema.org",
  "@type": type,
  "@id": `${absolute(path)}#webpage`,
  url: absolute(path),
  name,
  description,
  inLanguage: "en-IN",
  isPartOf: { "@id": websiteId },
  about: { "@id": gymId },
  primaryImageOfPage: { "@type": "ImageObject", url: absolute(defaultImage.url), width: 1200, height: 630 },
});

export const itemListLd = (name: string, items: { name: string; path: string }[]) => ({
  "@context": "https://schema.org",
  "@type": "ItemList",
  name,
  numberOfItems: items.length,
  itemListElement: items.map((i, n) => ({ "@type": "ListItem", position: n + 1, name: i.name, url: absolute(i.path) })),
});

export const websiteLd = () => ({
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": websiteId,
  url: siteUrl,
  name: gym.name,
  alternateName: [gym.shortName, "Strong Fitness Club Dindigul"],
  description: gym.description,
  inLanguage: "en-IN",
  publisher: { "@id": gymId },
});
