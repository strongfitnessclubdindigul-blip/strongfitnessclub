import Image from "next/image";
import Link from "next/link";
import type { ExerciseLite as Exercise } from "@/data/exercises/index";
import { levelLabel, muscleLabel, phaseMeta } from "@/data/exercises/muscles";

const levelDot = { beginner: "bg-emerald-400", intermediate: "bg-sky-400", expert: "bg-orange-400" };

/**
 * Compact card that works two-up on phones. Hover (desktop) swaps to the finish frame;
 * on touch the detail page animates the movement instead.
 */
export function ExerciseCard({ ex }: { ex: Exercise }) {
  const phase = ex.phases[0];
  return (
    <Link
      href={`/exercises/${ex.slug}`}
      className="card group flex h-full flex-col overflow-hidden transition-colors duration-200 hover:border-brand/60"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-[#e9e6df]">
        {ex.images[0] && (
          <Image
            src={ex.images[0]}
            alt={`${ex.name} start position`}
            fill
            sizes="(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 48vw"
            className="object-cover transition duration-500 group-hover:opacity-0"
          />
        )}
        {ex.images[1] && (
          <Image src={ex.images[1]} alt="" fill sizes="(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 48vw" className="object-cover opacity-0 transition duration-500 group-hover:opacity-100" />
        )}
        {phase && (
          <span className="absolute top-2 right-2 rounded-sm bg-ink px-1.5 py-0.5 text-[0.7rem] font-semibold tracking-wide text-paper uppercase">
            {phaseMeta[phase].short}
          </span>
        )}
        {ex.featured && <span className="absolute top-2 left-2 rounded-sm bg-brand px-1.5 py-0.5 text-[0.7rem] font-bold tracking-wide text-ink uppercase">Key lift</span>}
      </div>
      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <h3 className="line-clamp-2 text-sm leading-snug font-semibold sm:text-base">{ex.name}</h3>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-subtle sm:text-sm">
          <span className={`h-2 w-2 shrink-0 rounded-full ${levelDot[ex.level]}`} aria-hidden />
          <span className="truncate">
            {levelLabel[ex.level]} · {ex.equipment}
          </span>
        </p>
        {ex.primary[0] && (
          <span className="mt-auto pt-3">
            <span className="inline-block rounded-full bg-brand-soft px-2 py-0.5 text-xs text-brand">{muscleLabel(ex.primary[0])}</span>
          </span>
        )}
      </div>
    </Link>
  );
}
