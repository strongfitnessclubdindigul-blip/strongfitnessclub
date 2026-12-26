import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Icon } from "@/components/Icon";
import { PageHeader } from "@/components/PageHeader";
import { JsonLd } from "@/components/JsonLd";
import { itemListLd, pageMeta } from "@/lib/seo";
import { calcsByCategory, calculators } from "@/data/calculators";

export const metadata = pageMeta({
  title: "Fitness Calculators in kg: 1RM, Calories, BMI",
  description: `${calculators.length} free calculators in kg: one-rep max, strength level, plates, DOTS, calories, macros, protein, BMI and body fat, with Indian standards.`,
  path: "/calculators",
});

export default function CalculatorsHub() {
  return (
    <>
      <Navbar />
      <main id="main" className="container-x pb-24">
        <JsonLd data={itemListLd("Fitness calculators", calculators.map((c) => ({ name: c.title, path: `/calculators/${c.slug}` })))} />
        <PageHeader
          crumbs={[{ name: "Home", href: "/" }, { name: "Calculators" }]}
          title="Fitness calculators"
          intro={`${calculators.length} calculators in kg and cm. Calorie and protein targets use Indian reference values and everyday Indian foods.`}
        />

        <div className="mt-14 grid gap-x-12 gap-y-12 lg:grid-cols-2">
          {calcsByCategory.map((group) => (
            <section key={group.category} aria-labelledby={`cat-${group.category}`}>
              <h2 id={`cat-${group.category}`} className="label">
                {group.category}
              </h2>
              <ul className="mt-4 border-t border-line">
                {group.items.map((c) => (
                  <li key={c.slug} className="border-b border-line">
                    <Link href={`/calculators/${c.slug}`} className="group flex items-start gap-4 py-4 transition-colors">
                      <Icon name={c.icon} className="mt-0.5 h-5 w-5 shrink-0 text-subtle transition-colors group-hover:text-brand" />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2 font-semibold group-hover:text-brand">
                          {c.title}
                          {c.popular && <span className="rounded-sm border border-white/20 px-1.5 text-[0.7rem] font-semibold tracking-wide text-muted uppercase">Popular</span>}
                        </span>
                        <span className="mt-0.5 block text-[0.95rem] text-muted">{c.short}</span>
                      </span>
                      <Icon name="arrow" className="mt-1 h-4 w-4 shrink-0 text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-brand" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <p className="mt-16 max-w-2xl text-sm text-subtle">
          These tools give estimates for healthy adults. They are not medical advice. If you have a health condition, are pregnant or are under 18, check with a doctor before changing your diet or training.
        </p>
      </main>
      <Footer />
    </>
  );
}
