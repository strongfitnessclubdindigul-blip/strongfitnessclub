import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Icon } from "@/components/Icon";
import { PageHeader } from "@/components/PageHeader";
import { lifts, type Lift } from "@/lib/calc/strength";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "Strength Standards in kg for Men & Women",
  description: "How much should you squat, bench, deadlift, press and row for your bodyweight? Beginner to Elite one-rep max standards in kg, for men and women.",
  path: "/strength-standards",
});

export default function StandardsHub() {
  return (
    <>
      <Navbar />
      <main id="main" className="container-x pb-24">
        <PageHeader
          crumbs={[{ name: "Home", href: "/" }, { name: "Strength standards" }]}
          title="How strong should you be?"
          intro="Beginner to Elite one-rep max targets for your bodyweight, in kg, for men and women. Pick a lift to see the full table."
        />
        <ul className="mt-12 grid border-t border-line sm:grid-cols-2 sm:gap-x-12 lg:grid-cols-3">
          {(Object.keys(lifts) as Lift[]).map((k) => (
            <li key={k} className="border-b border-line">
              <Link href={`/strength-standards/${k}`} className="group flex min-h-16 items-center justify-between gap-4 py-4 text-lg font-semibold transition-colors hover:text-brand">
                {lifts[k].label} standards
                <Icon name="arrow" className="h-5 w-5 shrink-0 text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-brand" />
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-10 max-w-2xl text-sm text-subtle">
          These are Strong Fitness Club&apos;s own estimates, based on bodyweight ratios. They&apos;re a guide for setting goals, not a competition standard.
        </p>
      </main>
      <Footer />
    </>
  );
}
