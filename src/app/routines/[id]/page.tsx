import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PageHeader } from "@/components/PageHeader";
import { pageMeta } from "@/lib/seo";
import { RoutinePlayer } from "@/components/exercises/RoutinePlayer";
import { exercises } from "@/data/exercises/list";
import { phaseMeta } from "@/data/exercises/muscles";
import { findRoutine, routines, routineSeconds } from "@/data/routines";

export function generateStaticParams() {
  return routines.map((r) => ({ id: r.id }));
}

export async function generateMetadata({ params }: PageProps<"/routines/[id]">): Promise<Metadata> {
  const { id } = await params;
  const r = findRoutine(id);
  if (!r) return {};
  return pageMeta({
    title: `${r.title}: ${Math.round(routineSeconds(r) / 60)}-Minute Guided Routine`,
    description: `${r.short} ${r.steps.length} exercises with a built-in timer that moves you to the next one. Free, no sign-up.`,
    path: `/routines/${r.id}`,
  });
}

export default function RoutinePage({ params }: PageProps<"/routines/[id]">) {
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

async function Body({ params }: { params: PageProps<"/routines/[id]">["params"] }) {
  const { id } = await params;
  const r = findRoutine(id);
  if (!r) notFound();
  // Only pass the few exercises this routine needs to the client
  const map = Object.fromEntries(
    r.steps.map((s) => {
      const e = exercises.find((x) => x.slug === s.slug)!;
      return [s.slug, { slug: e.slug, name: e.name, images: e.images }];
    }),
  );

  return (
    <main id="main" className="container-x pb-24">
      <PageHeader
        compact
        crumbs={[{ name: "Home", href: "/" }, { name: "Routines", href: "/routines" }, { name: r.title }]}
        title={r.title}
        intro={
          <>
            {r.short}{" "}
            <span className="text-subtle">
              {phaseMeta[r.phase].label} · {Math.round(routineSeconds(r) / 60)} min · {r.when}
            </span>
          </>
        }
      />
      <div className="mt-8">
        <RoutinePlayer routine={r} exercises={map} />
      </div>
    </main>
  );
}
