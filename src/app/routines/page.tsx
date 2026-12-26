import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PageHeader } from "@/components/PageHeader";
import { RoutineCards } from "@/components/exercises/RoutineCards";
import { JsonLd } from "@/components/JsonLd";
import { itemListLd, pageMeta } from "@/lib/seo";
import { routines } from "@/data/routines";
import { phaseMeta } from "@/data/exercises/muscles";

export const metadata = pageMeta({
  title: "Guided Warm-up & Cool-down Routines",
  description: "Free follow-along warm-up, cool-down stretching and recovery routines. A built-in timer moves you to the next exercise and beeps when it's time to switch.",
  path: "/routines",
});

export default function RoutinesPage() {
  return (
    <>
      <Navbar />
      <main id="main" className="container-x pb-24">
        <JsonLd data={itemListLd("Guided routines", routines.map((r) => ({ name: r.title, path: `/routines/${r.id}` })))} />
        <PageHeader
          crumbs={[{ name: "Home", href: "/" }, { name: "Exercises", href: "/exercises" }, { name: "Routines" }]}
          title="Guided routines"
          intro="Press play and put the phone down. The timer moves you through each exercise and beeps when it's time to switch."
        />
        <dl className="mt-10 grid border-t border-line sm:grid-cols-3 sm:gap-x-8">
          {(Object.keys(phaseMeta) as (keyof typeof phaseMeta)[]).map((p) => (
            <div key={p} className="border-b border-line py-5">
              <dt className="font-semibold">{phaseMeta[p].label}</dt>
              <dd className="mt-1 text-[0.95rem] text-muted">{phaseMeta[p].text}</dd>
            </div>
          ))}
        </dl>
        <h2 className="sr-only">All routines</h2>
        <div className="mt-12">
          <RoutineCards />
        </div>
      </main>
      <Footer />
    </>
  );
}
