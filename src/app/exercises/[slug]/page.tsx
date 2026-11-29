import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Icon } from "@/components/Icon";
import { JsonLd } from "@/components/JsonLd";
import { PageHeader } from "@/components/PageHeader";
import { absolute, pageMeta } from "@/lib/seo";
import { ExerciseCard } from "@/components/exercises/ExerciseCard";
import { ExerciseAnimator, MusclesWorked, StandardsTable } from "@/components/exercises/ExerciseParts";
import { exercises } from "@/data/exercises/list";
import { levelLabel, muscleLabel, phaseMeta } from "@/data/exercises/muscles";
import { whatsappLink } from "@/data/gym";
import { lifts } from "@/lib/calc/strength";

const find = (slug: string) => exercises.find((e) => e.slug === slug);

export function generateStaticParams() {
  return exercises.map((e) => ({ slug: e.slug }));
}

export async function generateMetadata({ params }: PageProps<"/exercises/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const ex = find(slug);
  if (!ex) return {};
  const muscles = ex.primary.map(muscleLabel).join(", ");
  return pageMeta({
    title: `${ex.name}: How To, Muscles Worked`,
    description: `How to do the ${ex.name} step by step, with start and finish photos. Works the ${muscles.toLowerCase()}. ${levelLabel[ex.level]} level, ${ex.equipment.toLowerCase()}.`.slice(0, 200),
    path: `/exercises/${ex.slug}`,
    type: "article",
    image: ex.images[0] ? { url: ex.images[0], alt: `${ex.name} start position` } : undefined,
  });
}

const prescriptions: Record<string, { goal: string; dose: string; rest: string }[]> = {
  Strength: [
    { goal: "Build strength", dose: "4–5 sets × 3–6 reps", rest: "2–3 min" },
    { goal: "Build muscle", dose: "3–4 sets × 8–12 reps", rest: "60–90 s" },
    { goal: "Endurance / toning", dose: "2–3 sets × 15–20 reps", rest: "30–45 s" },
  ],
  Stretch: [
    { goal: "Flexibility", dose: "2–3 rounds × 20–30 s hold", rest: "Each side" },
    { goal: "Warm-up", dose: "1–2 rounds × 10 slow reps", rest: "—" },
  ],
  Cardio: [
    { goal: "Fat loss", dose: "20–40 min, steady pace", rest: "—" },
    { goal: "Fitness (HIIT)", dose: "8–10 rounds × 30 s hard / 60 s easy", rest: "—" },
  ],
  Plyometric: [{ goal: "Power", dose: "3–4 sets × 5–8 reps", rest: "90 s" }],
};

export default function ExercisePage({ params }: PageProps<"/exercises/[slug]">) {
  return (
    <>
      <Navbar />
      <Suspense fallback={<main id="main" className="container-x min-h-screen pt-32" aria-busy="true" />}>
        <ExerciseBody params={params} />
      </Suspense>
      <Footer />
    </>
  );
}

async function ExerciseBody({ params }: { params: PageProps<"/exercises/[slug]">["params"] }) {
  const { slug } = await params;
  const ex = find(slug);
  if (!ex) notFound();

  const alternatives = exercises
    .filter((e) => e.slug !== ex.slug && e.primary.some((m) => ex.primary.includes(m)) && e.category === ex.category)
    .slice(0, 4);
  const plan = prescriptions[ex.category] ?? prescriptions.Strength;
  const facts = [
    { k: "Level", v: levelLabel[ex.level] },
    { k: "Equipment", v: ex.equipment },
    { k: "Type", v: ex.category },
    ex.mechanic && { k: "Mechanic", v: ex.mechanic === "compound" ? "Compound" : "Isolation" },
    ex.force && { k: "Force", v: ex.force[0].toUpperCase() + ex.force.slice(1) },
  ].filter(Boolean) as { k: string; v: string }[];

  return (
    <main id="main" className="container-x pb-24">
      {ex.instructions.length > 0 && (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "HowTo",
            name: `How to do the ${ex.name}`,
            image: ex.images.map((i) => absolute(i)),
            tool: !["Bodyweight", "Other", "No equipment"].includes(ex.equipment) ? [{ "@type": "HowToTool", name: ex.equipment }] : undefined,
            step: ex.instructions.map((text, i) => ({ "@type": "HowToStep", position: i + 1, text })),
          }}
        />
      )}
      <PageHeader
        compact
        crumbs={[
          { name: "Home", href: "/" },
          { name: "Exercises", href: "/exercises" },
          ...(ex.primary[0] ? [{ name: muscleLabel(ex.primary[0]), href: `/exercises?muscle=${ex.primary[0]}` }] : []),
          { name: ex.name },
        ]}
        title={ex.name}
      />
      <div className="mt-4 flex flex-wrap gap-2">
        {ex.primary.map((m) => (
          <span key={m} className="rounded-md bg-brand px-2.5 py-1 text-sm font-semibold text-ink">
            {muscleLabel(m)}
          </span>
        ))}
        {ex.secondary.map((m) => (
          <span key={m} className="rounded-md border border-brand/50 px-2.5 py-1 text-sm text-brand">
            {muscleLabel(m)}
          </span>
        ))}
        {ex.phases.map((p) => (
          <span key={p} className="rounded-md border border-white/20 px-2.5 py-1 text-sm text-paper">
            Good for {phaseMeta[p].label.toLowerCase()}
          </span>
        ))}
      </div>

      <div className="mt-8 grid gap-6 md:grid-cols-[1.3fr_1fr] lg:grid-cols-[1.35fr_1fr]">
        <div className="min-w-0 space-y-6">
          <ExerciseAnimator images={ex.images} name={ex.name} />

          <section className="card p-6 sm:p-8">
            <h2 className="text-xl font-semibold">How to do it</h2>
            {ex.instructions.length ? (
              <ol className="mt-5 space-y-4">
                {ex.instructions.map((step, i) => (
                  <li key={i} className="flex gap-4">
                    <span className="w-7 shrink-0 pt-0.5 font-display text-lg text-brand tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                    <p className="pt-0.5 text-paper/90">{step}</p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-4 text-muted">Follow the start and finish photos above, and ask our trainers to check your form before adding weight.</p>
            )}
          </section>

          <section className="card p-6 sm:p-8">
            <h2 className="text-xl font-semibold">Sets & reps by goal</h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {plan.map((p) => (
                <div key={p.goal} className="border-t-2 border-brand/70 pt-3">
                  <p className="text-sm text-subtle">{p.goal}</p>
                  <p className="mt-1 font-semibold">{p.dose}</p>
                  <p className="mt-1 text-xs text-subtle">Rest: {p.rest}</p>
                </div>
              ))}
            </div>
          </section>

          {ex.standard && (
            <section className="card p-6 sm:p-8">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <h2 className="text-xl font-semibold">{lifts[ex.standard].label} standards (kg)</h2>
                <Link href={`/strength-standards/${ex.standard}`} className="link text-sm">
                  Full table
                </Link>
              </div>
              <div className="mt-5">
                <StandardsTable lift={ex.standard} compact />
              </div>
            </section>
          )}
        </div>

        <aside className="space-y-6 md:sticky md:top-24 md:self-start">
          <MusclesWorked primary={ex.primary} secondary={ex.secondary} />
          <dl className="card grid grid-cols-2 gap-px overflow-hidden bg-line">
            {facts.map((f) => (
              <div key={f.k} className="bg-card p-4">
                <dt className="text-xs text-subtle">{f.k}</dt>
                <dd className="mt-0.5 font-semibold">{f.v}</dd>
              </div>
            ))}
          </dl>
          {ex.category === "Strength" && (
            <div className="card space-y-2 p-5">
              <h2 className="font-semibold">Tools</h2>
              <Link href="/calculators/one-rep-max" className="flex min-h-11 items-center justify-between border-b border-line py-2 text-sm transition-colors hover:text-brand">
                One rep max calculator <Icon name="arrow" className="h-4 w-4 text-brand" />
              </Link>
              {ex.equipment === "Barbell" && (
                <Link href="/calculators/plate-calculator" className="flex min-h-11 items-center justify-between border-b border-line py-2 text-sm transition-colors hover:text-brand">
                  Plate calculator <Icon name="arrow" className="h-4 w-4 text-brand" />
                </Link>
              )}
            </div>
          )}
          <a
            href={whatsappLink(`Hi! Can a trainer check my form on the ${ex.name}?`)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary w-full"
          >
            <Icon name="whatsapp" className="h-5 w-5" /> Ask a trainer
          </a>
        </aside>
      </div>

      {alternatives.length > 0 && (
        <section className="mt-16">
          <h2 className="text-xl font-semibold">Alternatives for {muscleLabel(ex.primary[0] ?? "")}</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {alternatives.map((a) => (
              <ExerciseCard key={a.slug} ex={a} />
            ))}
          </div>
        </section>
      )}
      <p className="mt-16 text-xs text-subtle">Photos & instructions: free-exercise-db (public domain). Check with a trainer before heavy lifts.</p>
    </main>
  );
}
