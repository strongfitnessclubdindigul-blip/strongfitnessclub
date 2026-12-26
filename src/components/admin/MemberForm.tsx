"use client";

import { startTransition, useActionState, useState } from "react";
import { Field, FormMessage } from "./ui";
import { inputCls } from "./styles";
import type { ExtraField } from "@/lib/db/schema";
import { ExtraFields, MeasurementFields, OptionalPtFields, PhotoInput, PlanPaymentFields, Section, SignaturePad, type PlanOption, type TrainerOption } from "./FormParts";

type Action = (state: { error?: string; ok?: string } | undefined, f: FormData) => Promise<{ error?: string; ok?: string } | undefined>;

export type MemberDefaults = {
  name?: string;
  gender?: string | null;
  dob?: string | null;
  phone?: string;
  email?: string | null;
  address?: string | null;
  emergencyName?: string | null;
  emergencyPhone?: string | null;
  altPhone?: string | null;
  emergency2Name?: string | null;
  emergency2Phone?: string | null;
  idType?: string | null;
  idPhoto?: string | null;
  extra?: ExtraField[] | null;
  bloodGroup?: string | null;
  healthNotes?: string | null;
  batch?: string | null;
  guardianName?: string | null;
  photo?: string | null;
  consentWhatsapp?: boolean;
  consentOffers?: boolean;
  notes?: string | null;
};

/**
 * Digital admission form. Submitted with onSubmit (not a form action) so a
 * validation error never wipes what staff typed on the tablet.
 */
export function MemberForm({
  action,
  mode,
  plans = [],
  trainers = [],
  today,
  terms = [],
  batches,
  defaults = {},
  paper = null,
  startDefault,
  measureDefaults,
  planHint,
}: {
  action: Action;
  mode: "create" | "edit";
  plans?: PlanOption[];
  trainers?: TrainerOption[];
  today: string;
  terms?: { title: string; text: string }[];
  batches: string[];
  defaults?: MemberDefaults;
  /** Photos of the old paper form when moving a member from the register */
  paper?: { front: string; back: string } | null;
  startDefault?: string;
  measureDefaults?: { weight?: number; height?: number };
  planHint?: string;
}) {
  const [state, run, pending] = useActionState(action, undefined);
  const [dob, setDob] = useState(defaults.dob ?? "");
  const age = dob ? Math.floor((Date.parse(today) - Date.parse(dob)) / (365.25 * 86400_000)) : null;
  const minor = age != null && age < 18;

  return (
    <form
      method="post"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => run(fd));
        window.scrollTo({ top: 0, behavior: "smooth" });
      }}
      className="space-y-4"
    >
      <FormMessage state={state} />

      <Section title="Personal details">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name *" className="sm:col-span-2">
            <input name="name" required autoComplete="off" defaultValue={defaults.name} className={inputCls} />
          </Field>
          <Field label="Mobile / WhatsApp *">
            <input name="phone" type="tel" inputMode="tel" required defaultValue={defaults.phone} placeholder="98xxxxxxxx" className={inputCls} />
          </Field>
          <Field label="Other number">
            <input name="altPhone" type="tel" inputMode="tel" maxLength={30} defaultValue={defaults.altPhone ?? ""} className={inputCls} />
          </Field>
          <Field label="Email" hint="Welcome email and receipts go here." className="sm:col-span-2">
            <input name="email" type="email" defaultValue={defaults.email ?? ""} className={inputCls} />
          </Field>
          <Field label="Gender">
            <select name="gender" defaultValue={defaults.gender ?? ""} className={inputCls}>
              <option value="">Select</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </Field>
          <Field label="Date of birth" hint={age != null ? `Age ${age}` : undefined}>
            <input name="dob" type="date" value={dob} onChange={(e) => setDob(e.target.value)} max={today} className={inputCls} />
          </Field>
          <Field label="Address" className="sm:col-span-2">
            <textarea name="address" rows={2} defaultValue={defaults.address ?? ""} className={`${inputCls} resize-none`} />
          </Field>
          <Field label="Gym time (batch)">
            <select name="batch" defaultValue={defaults.batch ?? ""} className={inputCls}>
              <option value="">Select</option>
              {batches.map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
          </Field>
          <Field label="Blood group">
            <select name="bloodGroup" defaultValue={defaults.bloodGroup ?? ""} className={inputCls}>
              <option value="">Select</option>
              {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
          </Field>
          <Field label="Emergency contact 1: name">
            <input name="emergencyName" defaultValue={defaults.emergencyName ?? ""} className={inputCls} />
          </Field>
          <Field label="Emergency contact 1: number">
            <input name="emergencyPhone" type="tel" inputMode="tel" defaultValue={defaults.emergencyPhone ?? ""} className={inputCls} />
          </Field>
          <Field label="Emergency contact 2: name">
            <input name="emergency2Name" maxLength={80} defaultValue={defaults.emergency2Name ?? ""} className={inputCls} />
          </Field>
          <Field label="Emergency contact 2: number">
            <input name="emergency2Phone" type="tel" inputMode="tel" maxLength={30} defaultValue={defaults.emergency2Phone ?? ""} className={inputCls} />
          </Field>
          {minor && (
            <Field label="Parent / guardian name *" hint="Required for members under 18." className="sm:col-span-2">
              <input name="guardianName" required defaultValue={defaults.guardianName ?? ""} className={inputCls} />
            </Field>
          )}
          <div>
            <span className="text-sm font-medium text-muted">Member photo</span>
            <div className="mt-2">
              <PhotoInput initial={defaults.photo} />
            </div>
          </div>
          <div>
            <Field label="ID proof">
              <select name="idType" defaultValue={defaults.idType ?? ""} className={inputCls}>
                <option value="">Not collected</option>
                {["Aadhaar", "Driving licence", "Voter ID", "Passport", "Student ID", "Other"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>
            <div className="mt-3">
              <PhotoInput name="idPhoto" initial={defaults.idPhoto} size={1200} quality={0.7} label="Photo of the ID" />
            </div>
            <p className="mt-2 text-xs text-subtle">For Aadhaar, cover the first 8 digits before taking the photo.</p>
          </div>
          <div className="sm:col-span-2">
            <ExtraFields initial={defaults.extra} />
          </div>
        </div>
      </Section>

      <Section title="Health" defaultOpen={mode === "create"}>
        <Field label="Health conditions, injuries, medicines" hint="BP, sugar, thyroid, PCOD, asthma, back/knee pain, surgeries… Shared only with staff and trainers.">
          <textarea name="healthNotes" rows={3} defaultValue={defaults.healthNotes ?? ""} className={`${inputCls} resize-none`} />
        </Field>
      </Section>

      {mode === "create" && (
        <>
          <Section title="Membership & payment">
            {planHint && <p className="mb-4 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand">From the paper form: {planHint}</p>}
            <PlanPaymentFields plans={plans.filter((p) => p.kind === "membership")} defaultStart={startDefault ?? today} today={today} optionalPlan />
          </Section>

          <Section title="Personal training (optional)" defaultOpen={false}>
            <OptionalPtFields plans={plans.filter((p) => p.kind === "pt")} trainers={trainers} defaultStart={today} />
          </Section>

          <Section title="Body measurements (day one)" defaultOpen={false}>
            <MeasurementFields defaults={measureDefaults} />
          </Section>
        </>
      )}

      <Section title="Messages & notes" defaultOpen={mode === "create"}>
        <div className="space-y-3">
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" name="consentWhatsapp" defaultChecked={defaults.consentWhatsapp ?? true} className="h-5 w-5 accent-[#ffc72c]" />
            <span>Send receipts, reminders and progress reports on WhatsApp</span>
          </label>
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" name="consentOffers" defaultChecked={defaults.consentOffers ?? false} className="h-5 w-5 accent-[#ffc72c]" />
            <span>Send offers and announcements on WhatsApp</span>
          </label>
          <Field label="Internal notes (members don't see this)">
            <textarea name="notes" rows={2} defaultValue={defaults.notes ?? ""} className={`${inputCls} resize-none`} />
          </Field>
        </div>
      </Section>

      {mode === "create" && (
        <Section title={paper ? "Paper form, terms and messages" : "Terms & conditions and signature"}>
          {paper && (
            <div className="mb-4 rounded-xl border border-brand/40 bg-brand-soft p-4 text-sm">
              <p className="font-semibold text-brand">Moved from the paper register</p>
              <p className="mt-1 text-muted">The member already signed the paper form. Its photos are saved with this member, so the tablet signature below is optional.</p>
              <input type="hidden" name="paperFront" value={paper.front} />
              <input type="hidden" name="paperBack" value={paper.back} />
              <label className="mt-3 flex min-h-11 items-center gap-3 text-paper">
                <input type="checkbox" name="sendWelcome" value="on" className="h-5 w-5 accent-[#ffc72c]" />
                Also send the welcome message with the new member card now
              </label>
            </div>
          )}
          <ol className="max-h-72 space-y-2 overflow-y-auto rounded-xl border border-line bg-ink p-4 text-sm">
            {terms.map((t, i) => (
              <li key={t.title}>
                <span className="font-semibold">
                  {i + 1}. {t.title}.
                </span>{" "}
                <span className="text-muted">{t.text}</span>
              </li>
            ))}
          </ol>
          <label className="mt-4 flex min-h-11 items-start gap-3">
            <input type="checkbox" name="terms" required={!paper} defaultChecked={!!paper} className="mt-0.5 h-5 w-5 accent-[#ffc72c]" />
            <span>
              I have read and agree to the terms and conditions above, and I consent to {minor ? "my child's" : "my"} details and health information being stored by Strong Fitness Club to run my membership safely.
            </span>
          </label>
          <div className="mt-4">
            <SignaturePad />
          </div>
          <label className="mt-4 flex min-h-11 items-center gap-3 text-sm text-muted">
            <input type="checkbox" name="allowDuplicate" className="h-5 w-5 accent-[#ffc72c]" />
            Same mobile number as another member is OK (family members)
          </label>
        </Section>
      )}

      <div className="sticky bottom-0 -mx-4 border-t border-line bg-ink/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
        <button type="submit" disabled={pending} className="btn btn-primary w-full disabled:opacity-60 sm:w-auto">
          {pending ? (mode === "create" ? "Creating member…" : "Saving…") : mode === "create" ? (paper ? "Save member" : "Create member & send welcome") : "Save changes"}
        </button>
      </div>
    </form>
  );
}
