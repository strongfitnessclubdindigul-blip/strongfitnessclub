import Link from "next/link";
import { programs } from "@/data/gym";
import { Icon } from "../Icon";
import { SectionHeading } from "../SectionHeading";
import { FadeUp } from "../motion/Reveal";

export function Programs() {
  return (
    <section id="programs" className="section">
      <div className="container-x">
        <SectionHeading
          center
          eyebrow="Programs"
          title={
            <>
              Pick your goal. <span className="text-brand">We&apos;ll plan the rest.</span>
            </>
          }
        />

        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {programs.map((p, i) => (
            <FadeUp key={p.title} delay={(i % 3) * 0.06} className="h-full">
              <div className="card group flex h-full items-start gap-4 p-6 transition duration-300 hover:-translate-y-1 hover:border-brand/40 hover:bg-card-2">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/5 text-paper transition group-hover:bg-brand group-hover:text-ink">
                  <Icon name={p.icon} className="h-6 w-6" />
                </span>
                <div>
                  <h3 className="text-lg font-semibold">{p.title}</h3>
                  <p className="mt-1 text-[0.95rem] text-muted">{p.text}</p>
                </div>
              </div>
            </FadeUp>
          ))}
          <FadeUp delay={0.12} className="h-full">
            <div className="flex h-full flex-col justify-center rounded-3xl bg-brand p-6 text-ink">
              <p className="text-lg font-semibold">Not sure where to start?</p>
              <Link href="/#bmi" className="mt-2 inline-flex items-center gap-2 font-semibold underline-offset-4 hover:underline">
                Check your BMI <Icon name="arrow" className="h-4 w-4" />
              </Link>
            </div>
          </FadeUp>
        </div>
      </div>
    </section>
  );
}
