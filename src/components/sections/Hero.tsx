import Link from "next/link";
import { formatINR, gym, personalTraining, plans, whatsappLink } from "@/data/gym";
import { Icon } from "../Icon";
import { PlateGraphic } from "../PlateGraphic";

export function Hero() {
  const monthly = plans.find((p) => p.months === 1) ?? plans[0];
  return (
    <section id="home" className="relative overflow-hidden pt-32 pb-20 sm:pt-40 sm:pb-28">
      {/* soft backdrop */}
      <div className="pointer-events-none absolute -top-40 right-[-10%] h-[600px] w-[600px] rounded-full bg-brand/10 blur-[140px]" aria-hidden />

      <div className="container-x grid items-center gap-16 lg:grid-cols-[1.1fr_1fr]">
        <div className="hero-rise">
          <span className="chip">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand/60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-brand" />
            </span>
            {gym.hours.short}
          </span>

          <h1 className="mt-7 font-display text-[2.9rem] sm:text-6xl lg:text-[4.4rem]">
            Get stronger.
            <br />
            <span className="text-brand">See it every week.</span>
          </h1>

          <p className="mt-6 max-w-lg text-lg text-muted sm:text-xl">
            Dindigul&apos;s unisex gym with expert coaches, a free diet plan and a body checkup every week.
          </p>

          {/* Prices, big and first, so people see them without scrolling */}
          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            <Link href="/#pricing" className="group rounded-2xl bg-brand p-5 text-ink transition hover:-translate-y-0.5">
              <p className="text-sm font-bold tracking-wide uppercase">Gym membership</p>
              <p className="mt-1 flex flex-wrap items-baseline gap-x-1.5 font-display text-[2.6rem] leading-none sm:text-5xl lg:text-4xl xl:text-5xl">
                {formatINR(monthly.price)}
                <span className="font-sans text-lg font-bold">/ month</span>
              </p>
              <p className="mt-2 text-sm font-semibold text-ink/80">Diet plan + weekly body check included</p>
            </Link>
            <a
              href={whatsappLink(`Hi! I'm interested in Personal Training (${formatINR(personalTraining.price)} offer) at Strong Fitness Club.`)}
              target="_blank"
              rel="noopener noreferrer"
              className="relative rounded-2xl border-2 border-brand bg-card p-5 transition hover:-translate-y-0.5"
            >
              <span className="absolute -top-3 right-4 rounded-full bg-[#e11d48] px-3 py-1 text-xs font-bold tracking-wide text-white uppercase">Offer</span>
              <p className="text-sm font-bold tracking-wide text-brand uppercase">Personal trainer</p>
              <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
                <span className="font-display text-[2.6rem] leading-none sm:text-5xl lg:text-4xl xl:text-5xl">{formatINR(personalTraining.price)}</span>
                <span className="text-lg font-semibold text-subtle line-through">{formatINR(personalTraining.regularPrice)}</span>
              </p>
              <p className="mt-2 text-sm font-semibold text-muted">Per month · gym membership included</p>
            </a>
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link href="/#pricing" className="btn btn-primary">
              View plans <Icon name="arrow" className="h-5 w-5" />
            </Link>
            <a
              href={whatsappLink("Hi Strong Fitness Club! I'd like to know more about membership.")}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary"
            >
              <Icon name="whatsapp" className="h-5 w-5" /> Chat on WhatsApp
            </a>
          </div>

        </div>

        <div className="hero-fade relative mx-auto w-full max-w-[460px]">
          <PlateGraphic />

          {/* floating info cards */}
          <div className="animate-float absolute top-[6%] -left-2 rounded-2xl border border-line bg-card/95 p-3.5 pr-5 shadow-2xl backdrop-blur sm:-left-10">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-soft text-brand">
                <Icon name="scale" className="h-5 w-5" />
              </span>
              <div className="leading-tight">
                <p className="text-sm font-semibold">−1.2 kg</p>
                <p className="text-xs text-subtle">This week</p>
              </div>
            </div>
          </div>
          <div className="animate-float absolute -right-2 bottom-[10%] rounded-2xl border border-line bg-card/95 p-3.5 pr-5 shadow-2xl backdrop-blur [animation-delay:-3s] sm:-right-8">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#25D366]/15 text-[#25D366]">
                <Icon name="whatsapp" className="h-5 w-5" />
              </span>
              <div className="leading-tight">
                <p className="text-sm font-semibold">Diet plan sent</p>
                <p className="text-xs text-subtle">Free for members</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
