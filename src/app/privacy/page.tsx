import { LegalPage } from "@/components/LegalPage";
import { gym } from "@/data/gym";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "Privacy Policy",
  description: `How ${gym.name} collects, uses and protects your personal and health information, and the choices you have under India's DPDP Act.`,
  path: "/privacy",
});

const sections = [
  {
    h: "Information we collect",
    p: [
      "Enquiry details you share with us: name, mobile/WhatsApp number, email, the plan or program you are interested in, and your message.",
      "Admission details: name, gender, date of birth, address, contact numbers, emergency contact, membership and payment details.",
      "Health and fitness information you choose to share: height, weight, BMI, body measurements, blood group, existing health conditions and reports, used only to plan your training safely.",
    ],
  },
  {
    h: "How we use it",
    p: [
      "To respond to your enquiry and manage your membership.",
      "To send receipts, renewal reminders, diet plans, workout charts and progress reports by WhatsApp and email.",
      "To send occasional offers, only if you have agreed. You can opt out at any time by replying STOP.",
    ],
  },
  {
    h: "Your consent and rights",
    p: [
      "We process your personal and health data with your consent, in line with India's Digital Personal Data Protection Act, 2023.",
      "You may ask us to access, correct or delete your data, or withdraw consent, by contacting us using the details below.",
    ],
  },
  {
    h: "How we protect it",
    p: [
      "Access to member and health records is limited to authorised gym staff and your assigned trainer.",
      "We do not sell your data. We share it only with service providers needed to run our services (for example, messaging and email delivery).",
    ],
  },
  {
    h: "Cookies and website analytics",
    p: [
      "The website works without cookies. The calculators and exercise tools run in your browser and nothing you enter into them is sent to us.",
      "We use Google Tag Manager and Google Analytics to see which pages are visited and which buttons (such as WhatsApp or Call) are used, in aggregate. Analytics cookies are set only after you choose “Allow” on the cookie notice. Without that, Google receives only basic, cookie-free signals about the visit. We never allow advertising cookies.",
      "These tools are not loaded on the staff area, membership cards or receipts.",
      "You can change your choice at any time with the “Cookie settings” link in the footer. Choosing “Decline” keeps analytics cookies off.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" intro={`${gym.name} respects your privacy. This page explains what we collect and why.`}>
      <div className="space-y-12">
        {sections.map((s) => (
          <section key={s.h}>
            <h2 className="text-xl font-semibold">{s.h}</h2>
            <ul className="mt-4 list-disc space-y-2 pl-5 leading-relaxed text-paper/80 marker:text-brand">
              {s.p.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </section>
        ))}
        <section>
          <h2 className="text-xl font-semibold">Contact</h2>
          <p className="mt-4 leading-relaxed text-paper/80">
            {gym.name}, {gym.address.line1}, {gym.address.line2}, {gym.address.city} – {gym.address.pincode}.
            <br />
            Phone: {gym.phone} · Email: {gym.email}
          </p>
        </section>
      </div>
    </LegalPage>
  );
}
