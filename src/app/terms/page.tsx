import { LegalPage } from "@/components/LegalPage";
import { gym, terms } from "@/data/gym";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "Membership Terms & Conditions",
  description: `The 15 membership rules at ${gym.name}, Dindigul: fees and refunds, timings, attire, age limit, leave policy and conduct.`,
  path: "/terms",
});

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms & Conditions"
      intro={`These terms apply to every membership at ${gym.name}. They are also printed on our admission form and accepted at the time of joining.`}
    >
      <ol className="space-y-6">
        {terms.map((t, i) => (
          <li key={t.title} className="flex gap-5 border-b border-line pb-6">
            <span className="w-6 shrink-0 pt-0.5 text-sm font-semibold text-brand tabular-nums">{String(i + 1).padStart(2, "0")}</span>
            <div>
              <h2 className="text-lg font-semibold">{t.title}</h2>
              <p className="mt-1 text-muted">{t.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </LegalPage>
  );
}
