import Image from "next/image";
import { facilities, gym, images } from "@/data/gym";
import { Icon } from "../Icon";
import { SectionHeading } from "../SectionHeading";
import { FadeUp } from "../motion/Reveal";

/** The gym itself: our own photos, hours and what's on the floor. */
export function Facilities() {
  return (
    <section id="gym" className="section bg-ink-2">
      <div className="container-x">
        <SectionHeading
          eyebrow="The gym"
          title={
            <>
              Built for serious training. <span className="text-brand">Open all 7 days.</span>
            </>
          }
        />

        <div className="mt-14 grid gap-4 lg:grid-cols-3">
          <FadeUp className="relative min-h-[320px] overflow-hidden rounded-3xl lg:col-span-2 lg:row-span-2">
            <Image
              src={images.floor}
              alt="Inside Strong Fitness Club: treadmills, spin bikes and strength machines"
              fill
              sizes="(min-width: 1024px) 66vw, 100vw"
              className="object-cover brightness-[1.2] contrast-110"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-transparent to-transparent" />
            <span className="chip absolute bottom-5 left-5 bg-ink/70 text-paper backdrop-blur">Our training floor</span>
          </FadeUp>

          <FadeUp delay={0.06} className="card flex flex-col justify-between gap-6 bg-brand p-7 text-ink">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-ink/10">
              <Icon name="clock" className="h-6 w-6" />
            </span>
            <div>
              <ul className="space-y-3">
                {gym.hours.lines.map((h) => (
                  <li key={h.days}>
                    <p className="text-sm font-semibold uppercase">{h.days}</p>
                    <p className="font-display text-2xl leading-tight">{h.time.replace(", ", " & ")}</p>
                  </li>
                ))}
              </ul>
            </div>
          </FadeUp>

          <FadeUp delay={0.12} className="relative min-h-[220px] overflow-hidden rounded-3xl">
            <Image
              src={images.strength}
              alt="Strength machines at Strong Fitness Club"
              fill
              sizes="(min-width: 1024px) 33vw, 100vw"
              className="object-cover brightness-[1.2] contrast-110"
            />
          </FadeUp>
        </div>

        <FadeUp className="mt-4 grid gap-4 md:grid-cols-[1fr_auto]">
          <div className="card p-6 sm:p-7">
            <p className="text-sm text-subtle">On the floor</p>
            <ul className="mt-4 flex flex-wrap gap-2">
              {facilities.map((f) => (
                <li key={f} className="chip text-paper">
                  <Icon name="check" className="h-4 w-4 text-brand" />
                  {f}
                </li>
              ))}
            </ul>
          </div>
          <div className="card flex items-center gap-4 p-6 sm:p-7">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand">
              <Icon name="users" className="h-6 w-6" />
            </span>
            <div>
              <p className="font-semibold">Unisex & respectful</p>
              <p className="text-sm text-muted">Safe space for men & women, 14+</p>
            </div>
          </div>
        </FadeUp>
      </div>
    </section>
  );
}
