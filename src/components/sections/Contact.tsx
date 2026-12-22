"use client";

import { useState } from "react";
import { gym, plans, programs, whatsappLink } from "@/data/gym";
import { Icon } from "../Icon";
import { SectionHeading } from "../SectionHeading";

type Errors = Partial<Record<"name" | "phone" | "email", string>>;

const input =
  "mt-2 w-full rounded-2xl border border-line bg-ink px-4 py-3.5 text-paper outline-none transition placeholder:text-subtle focus:border-brand aria-[invalid=true]:border-red-400 [&>option]:bg-ink";

function Field({ label, error, children, className = "" }: { label: string; error?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="text-sm font-medium text-muted">{label}</span>
      {children}
      {error && <span className="mt-1.5 block text-sm text-red-400">{error}</span>}
    </label>
  );
}

export function Contact() {
  const [errors, setErrors] = useState<Errors>({});
  const [sent, setSent] = useState(false);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    const phone = String(data.get("phone") ?? "").replace(/[\s-]/g, "").replace(/^(\+91|91|0)/, "");
    const email = String(data.get("email") ?? "").trim();
    const interest = String(data.get("interest") ?? "");
    const timing = String(data.get("timing") ?? "");
    const message = String(data.get("message") ?? "").trim();

    const next: Errors = {};
    if (name.length < 2) next.name = "Please enter your name.";
    if (!/^[6-9]\d{9}$/.test(phone)) next.phone = "Enter a valid 10-digit mobile number.";
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) next.email = "Enter a valid email address.";
    setErrors(next);
    if (Object.keys(next).length) return;

    // Until the admin backend is ready, enquiries are sent to the gym's WhatsApp.
    const text = [
      "New enquiry from website",
      `Name: ${name}`,
      `Phone: ${phone}`,
      email && `Email: ${email}`,
      interest && `Interested in: ${interest}`,
      timing && `Preferred batch: ${timing}`,
      message && `Message: ${message}`,
    ]
      .filter(Boolean)
      .join("\n");
    window.open(whatsappLink(text), "_blank", "noopener,noreferrer");
    setSent(true);
    form.reset();
  }

  const info = [
    { icon: "map", label: "Address", value: `${gym.address.line1}, ${gym.address.line2}, ${gym.address.city} ${gym.address.pincode}`, href: gym.mapLink },
    { icon: "phone", label: "Call", value: gym.phone, href: gym.phoneHref },
    { icon: "mail", label: "Email", value: gym.email, href: `mailto:${gym.email}` },
    { icon: "clock", label: "Hours", value: gym.hours.lines.map((h) => `${h.days}: ${h.time}`).join(" · ") },
  ];

  return (
    <section id="contact" className="section bg-ink-2">
      <div className="container-x">
        <SectionHeading
          eyebrow="Contact"
          title={
            <>
              Come train <span className="text-brand">with us.</span>
            </>
          }
        />

        <div className="mt-12 grid gap-4 lg:grid-cols-[1fr_1.2fr]">
          <div className="grid gap-4">
            <ul className="card divide-y divide-line px-6">
              {info.map((it) => {
                const body = (
                  <>
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand">
                      <Icon name={it.icon} className="h-5 w-5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm text-subtle">{it.label}</span>
                      <span className="block break-words">{it.value}</span>
                    </span>
                  </>
                );
                return (
                  <li key={it.label}>
                    {it.href ? (
                      <a href={it.href} target={it.icon === "map" ? "_blank" : undefined} rel="noopener noreferrer" className="flex items-center gap-4 py-5 transition hover:text-brand">
                        {body}
                      </a>
                    ) : (
                      <div className="flex items-center gap-4 py-5">{body}</div>
                    )}
                  </li>
                );
              })}
            </ul>
            <div className="relative min-h-60 overflow-hidden rounded-3xl border border-line">
              <iframe
                title="Strong Fitness Club location on Google Maps"
                src={gym.mapEmbed}
                className="absolute inset-0 h-full w-full grayscale invert-[0.9] hue-rotate-180"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>

          <form onSubmit={onSubmit} noValidate data-track="enquiry" className="card grid content-start gap-5 p-6 sm:grid-cols-2 sm:p-8">
            <p className="text-xl font-semibold sm:col-span-2">Send us an enquiry</p>
            <Field label="Full name *" error={errors.name}>
              <input name="name" autoComplete="name" placeholder="Your name" className={input} aria-invalid={!!errors.name} />
            </Field>
            <Field label="Mobile / WhatsApp *" error={errors.phone}>
              <input name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="98xxxxxxxx" className={input} aria-invalid={!!errors.phone} />
            </Field>
            <Field label="Email" error={errors.email} className="sm:col-span-2">
              <input name="email" type="email" autoComplete="email" placeholder="you@example.com" className={input} aria-invalid={!!errors.email} />
            </Field>
            <Field label="Interested in">
              <select name="interest" className={input} defaultValue="">
                <option value="">Select</option>
                {plans.map((p) => (
                  <option key={p.id}>{p.name} plan</option>
                ))}
                <option>Personal Training</option>
                {programs.map((p) => (
                  <option key={p.title}>{p.title}</option>
                ))}
              </select>
            </Field>
            <Field label="Preferred batch">
              <select name="timing" className={input} defaultValue="">
                <option value="">Select</option>
                {gym.batches.map((b) => (
                  <option key={b.name}>{b.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Message" className="sm:col-span-2">
              <textarea name="message" rows={3} placeholder="Tell us your goal" className={`${input} resize-none`} />
            </Field>
            <div className="sm:col-span-2">
              <button type="submit" className="btn btn-primary w-full sm:w-auto">
                Send on WhatsApp <Icon name="arrow" className="h-5 w-5" />
              </button>
              <p className="mt-3 text-sm text-subtle">
                Opens WhatsApp with your details filled in.{" "}
                <a href="/privacy" className="underline underline-offset-4 hover:text-paper">
                  Privacy
                </a>
              </p>
              {sent && (
                <p role="status" className="mt-2 text-sm text-brand">
                  Thanks! Tap “Send” in WhatsApp to finish.
                </p>
              )}
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
