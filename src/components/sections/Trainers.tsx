import { trainers } from "@/data/gym";
import { CoachAvatar } from "../CoachAvatar";
import { SectionHeading } from "../SectionHeading";
import { FadeUp } from "../motion/Reveal";

/** Coach cards with drawn portraits until real trainer photos are supplied. */
export function Trainers() {
  return (
    <section id="coaches" className="section">
      <div className="container-x">
        <SectionHeading
          eyebrow="Coaches"
          title={
            <>
              In-house coaches. <span className="text-brand">Safe progress.</span>
            </>
          }
        />
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {trainers.map((t, i) => (
            <FadeUp key={t.role} delay={i * 0.06} className="card p-6 text-center transition hover:-translate-y-1 hover:border-white/15">
              <div className="relative mx-auto h-32 w-32">
                <svg viewBox="0 0 100 100" className="absolute inset-0" aria-hidden>
                  <circle cx="50" cy="50" r="47" fill="none" stroke="#ffc72c" strokeWidth="3" strokeDasharray="8 6" />
                </svg>
                <div className="absolute inset-[7px]">
                  <CoachAvatar id={t.initials} look={t.look} photo={t.photo} name={t.role} />
                </div>
              </div>
              <h3 className="mt-5 text-lg font-semibold">{t.role}</h3>
              <p className="mt-1 text-[0.95rem] text-muted">{t.focus}</p>
            </FadeUp>
          ))}
        </div>
      </div>
    </section>
  );
}
