import { gym, progressSteps } from "@/data/gym";
import { Icon } from "../Icon";
import { SectionHeading } from "../SectionHeading";
import { FadeUp } from "../motion/Reveal";

const rows = [
  { label: "Weight", value: "81.2 kg", delta: "−1.2" },
  { label: "Body fat", value: "25.3 %", delta: "−0.8" },
  { label: "Waist", value: "92 cm", delta: "−2" },
];

/** WhatsApp-style phone showing the weekly report members receive (drawn in code). */
function Phone() {
  return (
    <div className="relative mx-auto w-full max-w-[320px]">
      <div className="absolute -inset-8 rounded-full bg-brand/10 blur-3xl" aria-hidden />
      <div className="relative rounded-[2.5rem] border border-white/10 bg-[#0d0d0d] p-2.5 shadow-2xl">
        <div className="overflow-hidden rounded-[2rem] bg-[#0b141a]">
          <div className="flex items-center gap-3 bg-[#1f2c33] px-4 py-3">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-brand text-ink">
              <Icon name="dumbbell" className="h-5 w-5" />
            </span>
            <div className="leading-tight">
              <p className="text-sm font-semibold">{gym.name}</p>
              <p className="text-xs text-white/50">Business account</p>
            </div>
          </div>
          <div className="space-y-2.5 px-3 py-4 text-sm">
            <p className="w-fit max-w-[85%] rounded-xl rounded-tl-sm bg-[#202c33] px-3 py-2">Hi Ravi 👋 Your week 6 report is ready.</p>
            <div className="max-w-[92%] overflow-hidden rounded-xl rounded-tl-sm bg-[#202c33]">
              <div className="m-1.5 rounded-lg bg-ink p-3.5">
                <p className="text-xs font-semibold text-brand">WEEKLY REPORT</p>
                <ul className="mt-2.5 space-y-2">
                  {rows.map((r) => (
                    <li key={r.label} className="flex items-center justify-between text-[0.82rem]">
                      <span className="text-white/60">{r.label}</span>
                      <span className="font-medium">{r.value}</span>
                      <span className="rounded-md bg-brand-soft px-1.5 py-0.5 text-xs font-semibold text-brand">{r.delta}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full w-2/5 rounded-full bg-brand" />
                </div>
                <p className="mt-1.5 text-[0.7rem] text-white/50">Goal −10 kg · 40% done</p>
              </div>
              <p className="px-3 pb-2 text-[0.82rem]">Great work! Keep going 💪</p>
            </div>
            <p className="ml-auto w-fit rounded-xl rounded-tr-sm bg-[#005c4b] px-3 py-2">See you tomorrow 🔥</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Progress() {
  return (
    <section id="progress" className="section">
      <div className="container-x grid items-center gap-16 lg:grid-cols-2">
        <div>
          <SectionHeading
            eyebrow="Progress tracking"
            title={
              <>
                Your results, <span className="text-brand">on WhatsApp.</span>
              </>
            }
            text="Every week we measure. Every week you see it."
          />
          <ol className="mt-10 grid gap-3 sm:grid-cols-2">
            {progressSteps.map((s, i) => (
              <FadeUp as="li" key={s.title} delay={i * 0.06} className="card p-5">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-brand text-sm font-bold text-ink">{i + 1}</span>
                <p className="mt-4 font-semibold">{s.title}</p>
                <p className="mt-0.5 text-[0.95rem] text-muted">{s.text}</p>
              </FadeUp>
            ))}
          </ol>
        </div>
        <FadeUp delay={0.1}>
          <Phone />
          <p className="mt-5 text-center text-sm text-subtle">Sample message</p>
        </FadeUp>
      </div>
    </section>
  );
}
