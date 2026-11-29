import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

const links = [
  { href: "/", label: "Home page" },
  { href: "/#pricing", label: "Membership plans" },
  { href: "/exercises", label: "Exercise library" },
  { href: "/calculators", label: "Fitness calculators" },
];

export default function NotFound() {
  return (
    <>
      <Navbar />
      <main id="main" className="container-x pt-32 pb-24 sm:pt-40">
        <p className="label">Error 404</p>
        <h1 className="mt-5 font-display text-4xl sm:text-6xl">We couldn&apos;t find that page.</h1>
        <p className="mt-4 max-w-xl text-lg text-muted">The link may be old or mistyped. These are the pages people usually look for:</p>
        <ul className="mt-8 max-w-md border-t border-line">
          {links.map((l) => (
            <li key={l.href} className="border-b border-line">
              <Link href={l.href} className="flex min-h-12 items-center py-3 font-semibold transition-colors hover:text-brand">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </main>
      <Footer />
    </>
  );
}
