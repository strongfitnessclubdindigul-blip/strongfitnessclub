import Link from "next/link";
import { formatINR, personalTraining, planIncludes, plans, whatsappLink } from "@/data/gym";
import { Icon } from "../Icon";
import { SectionHeading } from "../SectionHeading";
import { FadeUp } from "../motion/Reveal";

export function Pricing() {
  return (
    <section id="pricing" className="section bg-ink-2">
      <div className="container-x">
        <SectionHeading
          center
          eyebrow="Membership"
          title={
            <>
              Simple plans. <span className="text-brand">Everything included.</span>
            </>
          }
        />

        <FadeUp className="mx-auto mt-8 flex max-w-3xl flex-wrap justify-center gap-2">
          {planIncludes.map((f) => (
            <span key={f} className="chip text-paper">
              <Icon name="check" className="h-4 w-4 text-brand" />
              {f}
            </span>
          ))}
        </FadeUp>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {plans.map((p, i) => {
            const perMonth = Math.round(p.price / p.months);
            const f = p.featured;
            return (
              <FadeUp key={p.id} delay={i * 0.06} className="h-full">
                <div
                  className={`relative flex h-full flex-col rounded-3xl p-7 transition duration-300 hover:-translate-y-1 ${
                    f ? "bg-brand text-ink shadow-[0_20px_60px_-20px_rgba(255,199,44,0.6)]" : "card hover:border-white/15"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold">{p.name}</h3>
                    {p.badge && <span className="rounded-full bg-ink px-3 py-1 text-xs font-semibold text-brand">{p.badge}</span>}
                  </div>
                  <p className={`text-sm ${f ? "text-ink/70" : "text-subtle"}`}>{p.period}</p>

                  <p className="mt-8 font-display text-[2.6rem] leading-none">{formatINR(p.price)}</p>
                  <p className={`mt-2 text-sm font-medium ${f ? "text-ink/80" : "text-muted"}`}>
                    {p.months > 1 ? `${formatINR(perMonth)} / month` : "Pay monthly"}
                  </p>

                  <div className="mt-6 flex-1">
                    {p.save && (
                      <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${f ? "bg-ink/10" : "bg-brand-soft text-brand"}`}>
                        {p.save}
                      </span>
                    )}
                  </div>

                  <a
                    href={whatsappLink(`Hi! I'd like to join the ${p.name} plan (${formatINR(p.price)}) at Strong Fitness Club.`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`btn mt-8 w-full ${f ? "bg-ink text-paper hover:bg-ink/85" : "btn-secondary"}`}
                  >
                    Choose {p.name}
                  </a>
                </div>
              </FadeUp>
            );
          })}
        </div>

        <FadeUp className="card mt-4 flex flex-col gap-5 p-7 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand">
              <Icon name="users" className="h-6 w-6" />
            </span>
            <div>
              <h3 className="flex items-center gap-2 text-lg font-semibold">
                {personalTraining.name}
                <span className="rounded-full bg-[#e11d48] px-2.5 py-0.5 text-xs font-bold text-white uppercase">Offer</span>
              </h3>
              <p className="text-[0.95rem] text-muted">{personalTraining.text}</p>
            </div>
          </div>
          <div className="flex items-center gap-5">
            <p className="font-display text-3xl whitespace-nowrap">
              <span className="mr-2 font-sans text-lg font-semibold text-subtle line-through">{formatINR(personalTraining.regularPrice)}</span>
              {formatINR(personalTraining.price)}
              <span className="text-base font-normal text-subtle"> /mo</span>
            </p>
            <a
              href={whatsappLink("Hi! I'm interested in Personal Training at Strong Fitness Club.")}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary whitespace-nowrap"
            >
              Book PT
            </a>
          </div>
        </FadeUp>

        <p className="mt-8 text-center text-sm text-subtle">
          Fees are non-refundable and non-transferable.{" "}
          <Link href="/terms" className="text-muted underline underline-offset-4 hover:text-paper">
            Terms
          </Link>
        </p>
      </div>
    </section>
  );
}
