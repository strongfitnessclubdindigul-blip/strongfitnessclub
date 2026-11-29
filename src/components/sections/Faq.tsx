import { faqs, whatsappLink } from "@/data/gym";
import { Icon } from "../Icon";
import { SectionHeading } from "../SectionHeading";

export function Faq() {
  return (
    <section id="faq" className="section">
      <div className="container-x grid gap-12 lg:grid-cols-[1fr_1.5fr]">
        <div>
          <SectionHeading eyebrow="FAQ" title="Questions? Answered." text="Still unsure? We reply fast on WhatsApp." />
          <a href={whatsappLink("Hi! I have a question about Strong Fitness Club.")} target="_blank" rel="noopener noreferrer" className="btn btn-secondary mt-8">
            <Icon name="whatsapp" className="h-5 w-5" /> Ask us
          </a>
        </div>
        <div className="space-y-3">
          {faqs.map((f) => (
            <details key={f.q} className="card group px-6 open:bg-card-2">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-[1.05rem] font-semibold marker:content-none [&::-webkit-details-marker]:hidden">
                {f.q}
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/5 text-brand transition-transform duration-300 group-open:rotate-45">
                  <Icon name="plus" className="h-4 w-4" />
                </span>
              </summary>
              <p className="pb-6 text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
