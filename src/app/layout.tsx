import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Archivo, Inter } from "next/font/google";
import { gym } from "@/data/gym";
import { JsonLd } from "@/components/JsonLd";
import { Analytics, CookieNotice } from "@/components/Analytics";
import { GtmHead } from "@/components/GtmHead";
import { defaultImage, gymLd, siteUrl, websiteLd } from "@/lib/seo";
import "./globals.css";

// Only the weights we use are downloaded; `swap` keeps text visible while fonts load.
const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"], display: "swap", weight: ["600", "700", "800"] });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: `${gym.name}: Unisex Gym in Dindigul`, template: `%s | ${gym.name}` },
  description: gym.description,
  applicationName: gym.name,
  authors: [{ name: gym.name, url: siteUrl }],
  creator: gym.name,
  publisher: gym.name,
  category: "fitness",
  // Fallback share card; each page replaces this through pageMeta (lib/seo).
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: gym.name,
    images: [defaultImage],
  },
  twitter: { card: "summary_large_image", images: [{ url: defaultImage.url, alt: defaultImage.alt }] },
  // Full snippets, large image previews: search and AI answers may quote the pages freely.
  robots: {
    index: true,
    follow: true,
    "max-image-preview": "large",
    "max-snippet": -1,
    "max-video-preview": -1,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  },
  appleWebApp: { capable: true, title: gym.shortName, statusBarStyle: "black" },
  // Location hints read by Bing and some directories
  other: { "geo.region": "IN-TN", "geo.placename": `${gym.address.city}, ${gym.address.state}` },
  formatDetection: { telephone: true, address: true, email: true },
  // Set these in Vercel → Settings → Environment Variables after verifying ownership.
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
    other: process.env.BING_SITE_VERIFICATION ? { "msvalidate.01": process.env.BING_SITE_VERIFICATION } : undefined,
  },
};

export const viewport: Viewport = {
  themeColor: "#0a0a0a",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" suppressHydrationWarning data-scroll-behavior="smooth" className={`${archivo.variable} ${inter.variable}`}>
      <head>
        <GtmHead />
      </head>
      <body className="min-h-dvh">
        <a href="#main" className="sr-only z-[60] rounded-md bg-brand px-4 py-2 font-semibold text-ink focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
          Skip to content
        </a>
        <JsonLd data={[gymLd(), websiteLd()]} />
        {children}
        <CookieNotice />
        {/* Reads the current path, so it needs its own boundary on dynamic routes */}
        <Suspense fallback={null}>
          <Analytics />
        </Suspense>
      </body>
    </html>
  );
}
