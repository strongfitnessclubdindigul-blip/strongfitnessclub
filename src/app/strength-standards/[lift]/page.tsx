import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PageHeader } from "@/components/PageHeader";
import { pageMeta } from "@/lib/seo";
import { StandardsTable } from "@/components/exercises/ExerciseParts";
import { exercises } from "@/data/exercises/list";
import { levels, lifts, type Lift } from "@/lib/calc/strength";

const isLift = (s: string): s is Lift => s in lifts;

export function generateStaticParams() {
  return Object.keys(lifts).map((lift) => ({ lift }));
}

export async function generateMetadata({ params }: PageProps<"/strength-standards/[lift]">): Promise<Metadata> {
  const { lift } = await params;
  if (!isLift(lift)) return {};
  const name = lifts[lift].label;
  return pageMeta({
    title: `${name} Standards by Bodyweight in kg`,
    description: `How much should you ${name.toLowerCase()}? Beginner, novice, intermediate, advanced and elite ${name.toLowerCase()} one-rep max targets by bodyweight, in kg, for men and women.`,
    path: `/strength-standards/${lift}`,
  });
}

const meaning = [
  "Can do the movement with good form. Trained about a month.",
  "Trained regularly for around six months.",
  "Trained consistently for a couple of years.",
  "Years of focused training and progression.",
  "Competitive-level strength.",
];

export default function LiftStandards({ params }: PageProps<"/strength-standards/[lift]">) {
  return (
    <>
      <Navbar />
      <Suspense fallback={<main id="main" className="container-x min-h-screen pt-32" aria-busy="true" />}>
        <Body params={params} />
      </Suspense>
      <Footer />
    </>
  );
}

async function Body({ params }: { params: PageProps<"/strength-standards/[lift]">["params"] }) {
  const { lift } = await params;
  if (!isLift(lift)) notFound();
  const ex = exercises.find((e) => e.standard === lift);

  return (
    <main id="main" className="container-x pb-24">
      <PageHeader
        compact
        crumbs={[{ name: "Home", href: "/" }, { name: "Strength standards", href: "/strength-standards" }, { name: lifts[lift].label }]}
        title={`${lifts[lift].label} standards`}
        intro="One-rep max targets in kg for your bodyweight. Find your bodyweight row, then read across to see where your best lift sits."
      />

      <div className="mt-10 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <section className="card min-w-0 p-5 sm:p-8">
          <StandardsTable lift={lift} />
        </section>
        <aside className="space-y-4">
          <div className="card p-6">
            <h2 className="font-semibold">What the levels mean</h2>
            <ul className="mt-4 space-y-3 text-sm">
              {levels.map((l, i) => (
                <li key={l}>
                  <span className="font-semibold text-brand">{l}:</span> <span className="text-muted">{meaning[i]}</span>
                </li>
              ))}
            </ul>
          </div>
          <Link href="/calculators/strength-level" className="btn btn-primary w-full">
            Check your level
          </Link>
          {ex && (
            <Link href={`/exercises/${ex.slug}`} className="btn btn-secondary w-full">
              How to {lifts[lift].label.toLowerCase()}
            </Link>
          )}
        </aside>
      </div>
    </main>
  );
}
