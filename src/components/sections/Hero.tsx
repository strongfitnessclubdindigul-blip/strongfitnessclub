import Link from "next/link";
import { gym, stats, whatsappLink } from "@/data/gym";
import { Icon } from "../Icon";
import { PlateGraphic } from "../PlateGraphic";
import { FadeUp } from "../motion/Reveal";

export function Hero() {
  return (
    <section id="home" className="relative overflow-hidden pt-32 pb-20 sm:pt-40 sm:pb-28">
      {/* soft backdrop */}
      <div className="pointer-events-none absolute -top-40 right-[-10%] h-[600px] w-[600px] rounded-full bg-brand/10 blur-[140px]" aria-hidden />

      <div className="container-x grid items-center gap-16 lg:grid-cols-[1.1fr_1fr]">
        <FadeUp>
          <span className="chip">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand/60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-brand" />
            </span>
            Open daily · {gym.hours.open} – {gym.hours.close}
          </span>

          <h1 className="mt-7 font-display text-[2.9rem] sm:text-6xl lg:text-[4.4rem]">
            Get stronger.
            <br />
            <span className="text-brand">See it every week.</span>
          </h1>

          <p className="mt-6 max-w-lg text-lg text-muted sm:text-xl">
            Dindigul&apos;s unisex gym with expert coaches, a free diet plan and a body checkup every week.
          </p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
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

          <dl className="mt-12 flex gap-10">
            {stats.map((s) => (
              <div key={s.label} className="flex flex-col-reverse">
                <dt className="mt-1 text-sm text-subtle">{s.label}</dt>
                <dd className="font-display text-3xl">{s.value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-subtle">*On the annual plan</p>
        </FadeUp>

        <FadeUp delay={0.15} className="relative mx-auto w-full max-w-[460px]">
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
        </FadeUp>
      </div>
    </section>
  );
}
