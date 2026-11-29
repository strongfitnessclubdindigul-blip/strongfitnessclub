import Image from "next/image";
import Link from "next/link";
import { exercises } from "@/data/exercises/list";
import { phaseMeta } from "@/data/exercises/muscles";
import { routines, routineSeconds } from "@/data/routines";

const cover = (slug: string) => exercises.find((e) => e.slug === slug)?.images[0];

/** Cards linking to the guided, timed routines. */
export function RoutineCards() {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {routines.map((r) => {
        const img = cover(r.steps[Math.min(2, r.steps.length - 1)].slug);
        return (
          <Link key={r.id} href={`/routines/${r.id}`} className="card group overflow-hidden transition-colors duration-200 hover:border-brand/60">
            <div className="relative aspect-[16/9] bg-[#e9e6df]">
              {img && <Image src={img} alt="" fill sizes="(min-width: 1024px) 30vw, 90vw" className="object-cover" />}
              <span className="absolute top-3 left-3 rounded-sm bg-ink px-2 py-0.5 text-[0.72rem] font-semibold tracking-wide uppercase">
                {phaseMeta[r.phase].short}
              </span>
            </div>
            <div className="p-5">
              <p className="text-sm text-subtle tabular-nums">
                {Math.round(routineSeconds(r) / 60)} min · {r.steps.length} moves
              </p>
              <h3 className="mt-1 text-lg font-semibold group-hover:text-brand">{r.title}</h3>
              <p className="mt-1 text-[0.95rem] text-muted">{r.short}</p>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
