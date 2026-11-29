import Link from "next/link";
import { Suspense } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PageHeader } from "@/components/PageHeader";
import { pageMeta } from "@/lib/seo";
import { ExerciseExplorer } from "@/components/exercises/ExerciseExplorer";
import { RoutineCards } from "@/components/exercises/RoutineCards";
import { exerciseIndex } from "@/data/exercises/index";

const count = Math.floor(exerciseIndex.length / 50) * 50;

export const metadata = pageMeta({
  title: "Exercise Library with Muscle Map",
  description: `Tap a muscle on the body map to find ${count}+ exercises with step-by-step instructions and photos. Includes warm-up, cool-down and recovery moves.`,
  path: "/exercises",
});

export default function ExercisesPage() {
  return (
    <>
      <Navbar />
      <main id="main" className="container-x pb-24">
        <PageHeader
          compact
          crumbs={[{ name: "Home", href: "/" }, { name: "Exercises" }]}
          title="Exercise library"
          intro={`Tap a muscle to see how to train it. ${count}+ exercises with photos and steps.`}
          aside={
            <Link href="/routines" className="btn btn-secondary hidden !min-h-11 text-sm sm:inline-flex">
              Guided routines
            </Link>
          }
        />
        <div className="mt-4">
          {/* Explorer reads ?muscle= from the URL, so it renders inside Suspense */}
          <Suspense fallback={<div className="card mt-6 h-[60vh]" aria-busy="true" />}>
            <ExerciseExplorer />
          </Suspense>
        </div>

        <section className="mt-20" aria-labelledby="routines-title">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="routines-title" className="font-display text-3xl sm:text-4xl">Guided routines</h2>
              <p className="mt-2 text-muted">Press play and follow along. The timer moves you to the next exercise.</p>
            </div>
            <Link href="/routines" className="link text-sm">
              All routines
            </Link>
          </div>
          <div className="mt-6">
            <RoutineCards />
          </div>
        </section>

        <p className="mt-16 text-xs text-subtle">
          Exercise photos and data: free-exercise-db (public domain). Body illustration: react-native-body-highlighter (MIT).
        </p>
      </main>
      <Footer />
    </>
  );
}
