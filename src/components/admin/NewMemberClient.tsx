"use client";

import { useState, useTransition } from "react";
import { readPaperForm, type ScanState } from "@/app/admin/_actions/members";
import { MemberForm, type MemberDefaults } from "./MemberForm";
import { PhotoInput, type PlanOption, type TrainerOption } from "./FormParts";
import { createMember } from "@/app/admin/_actions/members";

type Props = {
  initial?: { name?: string; phone?: string };
  plans: PlanOption[];
  trainers: TrainerOption[];
  today: string;
  terms: { title: string; text: string }[];
  batches: string[];
  scanReady: boolean;
};

/**
 * New member page: optional "from the old register" step first. Staff photograph
 * the front and back of the paper form; the form below is filled from it, and
 * anything missing or unclear is typed by hand. The photos are saved with the member.
 */
export function NewMemberClient(p: Props) {
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [paper, setPaper] = useState<{ front: string; back: string } | null>(null);
  const [filled, setFilled] = useState<{ defaults: MemberDefaults; start?: string; measure?: { weight?: number; height?: number }; hint?: string; key: number }>({ defaults: p.initial ?? {}, key: 0 });
  const [state, setState] = useState<ScanState>(undefined);
  const [pending, startTransition] = useTransition();

  function apply(fields: NonNullable<NonNullable<ScanState>["fields"]>) {
    const batch = fields.batch ? p.batches.find((b) => b.toLowerCase().startsWith(fields.batch!.toLowerCase())) : undefined;
    const notes = [fields.age && !fields.dob ? `Age on paper form: ${fields.age}` : null, fields.notes ?? null].filter(Boolean).join(". ");
    const hint = [
      fields.planName ? `plan ${fields.planName}` : null,
      fields.joinDate ? `joined ${fields.joinDate.split("-").reverse().join("-")}` : null,
      fields.amountPaid ? `paid ₹${fields.amountPaid.toLocaleString("en-IN")}${fields.paymentMode ? ` (${fields.paymentMode})` : ""}` : null,
    ]
      .filter(Boolean)
      .join(", ");
    setPaper({ front, back });
    setFilled((f) => ({
      key: f.key + 1,
      start: fields.joinDate,
      measure: { weight: fields.weight, height: fields.height },
      hint: hint || undefined,
      defaults: {
        name: fields.name,
        gender: fields.gender ?? null,
        dob: fields.dob ?? null,
        phone: fields.phone,
        email: fields.email ?? null,
        address: fields.address ?? null,
        emergencyName: fields.emergencyName ?? null,
        emergencyPhone: fields.emergencyPhone ?? null,
        bloodGroup: fields.bloodGroup ?? null,
        healthNotes: fields.healthNotes ?? null,
        batch: batch ?? null,
        notes: notes || null,
        consentWhatsapp: true,
      },
    }));
  }

  const found = state?.fields ? Object.keys(state.fields).length : 0;

  return (
    <div className="space-y-4">
      <details className="group rounded-2xl border border-brand/40 bg-card" open={!paper}>
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between px-5 font-semibold [&::-webkit-details-marker]:hidden">
          Moving a member from the old register? Upload the form photos
          <span aria-hidden className="text-brand transition-transform group-open:rotate-45">
            +
          </span>
        </summary>
        <div className="space-y-4 border-t border-line p-5">
          <p className="text-sm text-muted">
            Photograph the front and back of the paper form flat, in good light. {p.scanReady ? "The details are read automatically; check them and fill anything missing." : "Automatic reading isn't set up yet, so the photos are shown next to the form for you to type from."}
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-sm font-medium text-muted">Front</p>
              <PhotoInput name="front_preview" size={1400} quality={0.75} onChange={setFront} label="Photo of front" />
            </div>
            <div>
              <p className="mb-2 text-sm font-medium text-muted">Back</p>
              <PhotoInput name="back_preview" size={1400} quality={0.75} onChange={setBack} label="Photo of back" />
            </div>
          </div>
          {state?.error && (
            <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">
              {state.error}
            </p>
          )}
          {state?.fields && (
            <p role="status" className="rounded-lg bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">
              Read {found} detail{found === 1 ? "" : "s"} from the form. Check the form below and fill anything missing.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {p.scanReady && (
              <button
                type="button"
                disabled={pending || (!front && !back)}
                onClick={() => {
                  const fd = new FormData();
                  fd.set("front", front);
                  fd.set("back", back);
                  startTransition(async () => {
                    const res = await readPaperForm(undefined, fd);
                    setState(res);
                    if (res?.fields) apply(res.fields);
                  });
                }}
                className="btn btn-primary disabled:opacity-50"
              >
                {pending ? "Reading the form…" : "Read the form and fill details"}
              </button>
            )}
            <button
              type="button"
              disabled={!front && !back}
              onClick={() => setPaper({ front, back })}
              className="btn btn-secondary disabled:opacity-50"
            >
              {p.scanReady ? "I'll type it myself" : "Use these photos"}
            </button>
          </div>
        </div>
      </details>

      <div className={paper ? "grid gap-4 xl:grid-cols-[1fr_minmax(0,420px)]" : ""}>
        <MemberForm
          key={filled.key}
          mode="create"
          action={createMember}
          plans={p.plans}
          trainers={p.trainers}
          today={p.today}
          terms={p.terms}
          batches={p.batches}
          defaults={filled.defaults}
          paper={paper}
          startDefault={filled.start}
          measureDefaults={filled.measure}
          planHint={filled.hint}
        />
        {paper && (
          <aside className="space-y-3 xl:sticky xl:top-4 xl:self-start" aria-label="Paper form photos">
            <p className="text-sm font-medium text-muted">Paper form (for checking)</p>
            {[paper.front, paper.back].filter(Boolean).map((src, i) => (
              // eslint-disable-next-line @next/next/no-img-element -- local photo preview
              <img key={i} src={src} alt={i === 0 ? "Front of the paper form" : "Back of the paper form"} className="w-full rounded-xl border border-line bg-white" />
            ))}
          </aside>
        )}
      </div>
    </div>
  );
}
