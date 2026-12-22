import Image from "next/image";
import Link from "next/link";
import { gym, images, navLinks, whatsappLink } from "@/data/gym";
import { Icon } from "./Icon";
import { CookieSettingsButton } from "./Analytics";

export function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="container-x pt-16 pb-24 sm:pb-16">
        {/* CTA band */}
        <div className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-brand p-7 text-ink sm:p-10 md:flex-row md:items-center">
          <div>
            <p className="font-display text-3xl sm:text-4xl">Come in and look around.</p>
            <p className="mt-2 font-medium text-ink/80">Meet a coach and get measured. {gym.hours.short}.</p>
          </div>
          <a href={whatsappLink("Hi! I'd like to visit Strong Fitness Club.")} target="_blank" rel="noopener noreferrer" className="btn btn-dark shrink-0">
            <Icon name="whatsapp" className="h-5 w-5" /> Book a visit
          </a>
        </div>

        <div className="mt-16 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-3">
              <Image src={images.logo} alt={`${gym.name} logo`} width={52} height={52} className="rounded-full" />
              <p className="font-display text-lg">Strong Fitness Club</p>
            </div>
            <p className="mt-4 max-w-xs text-[0.95rem] text-muted">A unisex gym on 80 Feet Road, Dindigul. Diet plan, workout chart and a weekly body check with every membership.</p>
            <div className="mt-5 flex gap-2">
              {(["instagram", "facebook", "youtube"] as const).filter((s) => gym.social[s]).map((s) => (
                <a
                  key={s}
                  href={gym.social[s]}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${gym.name} on ${s[0].toUpperCase() + s.slice(1)}`}
                  className="grid h-11 w-11 place-items-center rounded-lg border border-line text-muted transition-colors hover:border-brand hover:text-brand"
                >
                  <Icon name={s} className="h-5 w-5" />
                </a>
              ))}
            </div>
          </div>

          <nav aria-label="Footer">
            <h2 className="font-semibold">Explore</h2>
            <ul className="mt-4 space-y-2.5 text-muted">
              {navLinks.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="hover:text-paper">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h2 className="font-semibold">Visit</h2>
            <address className="mt-4 space-y-1 text-muted not-italic">
              <p>{gym.address.line1}</p>
              <p>{gym.address.line2}</p>
              <p>
                {gym.address.city} {gym.address.pincode}
              </p>
            </address>
          </div>

          <div>
            <h2 className="font-semibold">Contact</h2>
            <ul className="mt-4 space-y-2.5 text-muted">
              <li>
                <a href={gym.phoneHref} className="hover:text-paper">
                  {gym.phone}
                </a>
              </li>
              <li>
                <a href={`mailto:${gym.email}`} className="break-all hover:text-paper">
                  {gym.email}
                </a>
              </li>
              {gym.hours.lines.map((h) => (
                <li key={h.days}>
                  <span className="block text-paper">{h.days}</span>
                  {h.time}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-3 border-t border-line pt-6 text-sm text-subtle sm:flex-row sm:justify-between">
          <p>© {gym.name}, Dindigul</p>
          <p className="flex gap-6">
            <Link href="/terms" className="hover:text-paper">
              Terms
            </Link>
            <Link href="/privacy" className="hover:text-paper">
              Privacy
            </Link>
            <CookieSettingsButton />
          </p>
        </div>
      </div>
    </footer>
  );
}
