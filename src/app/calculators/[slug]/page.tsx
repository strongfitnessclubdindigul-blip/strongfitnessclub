import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Icon } from "@/components/Icon";
import { PageHeader } from "@/components/PageHeader";
import { JsonLd } from "@/components/JsonLd";
import { absolute, gymId, pageMeta } from "@/lib/seo";
import { CalculatorView } from "@/components/calc/CalculatorView";
import { calculators, findCalc } from "@/data/calculators";

export function generateStaticParams() {
  return calculators.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/calculators/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const c = findCalc(slug);
  if (!c) return {};
  return pageMeta({
    title: `${/calculator|score|points|total|intake/i.test(c.title) ? c.title : `${c.title} Calculator`} (kg)`,
    description: c.description,
    path: `/calculators/${c.slug}`,
  });
}

/** Static shell (nav + footer) renders instantly; the slug-dependent body streams in. */
export default function CalculatorPage({ params }: PageProps<"/calculators/[slug]">) {
  return (
    <>
      <Navbar />
      <Suspense fallback={<CalcSkeleton />}>
        <CalculatorBody params={params} />
      </Suspense>
      <Footer />
    </>
  );
}

function CalcSkeleton() {
  return (
    <main id="main" className="container-x pt-28 pb-24 sm:pt-36" aria-busy="true">
      <div className="h-4 w-40 rounded bg-white/5" />
      <div className="mt-6 h-12 w-80 max-w-full rounded-lg bg-white/5" />
      <div className="mt-4 h-6 w-full max-w-2xl rounded bg-white/5" />
      <div className="mt-10 grid gap-4 lg:grid-cols-2">
        <div className="card h-96" />
        <div className="card h-96" />
      </div>
    </main>
  );
}

async function CalculatorBody({ params }: { params: PageProps<"/calculators/[slug]">["params"] }) {
  const { slug } = await params;
  const calc = findCalc(slug);
  if (!calc) notFound();
  const related = calculators.filter((c) => c.category === calc.category && c.slug !== calc.slug);

  return (
    <>
      <main id="main" className="container-x pb-24">
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "WebApplication",
            name: calc.title,
            description: calc.description,
            url: absolute(`/calculators/${calc.slug}`),
            applicationCategory: "HealthApplication",
            operatingSystem: "Any",
            browserRequirements: "Requires JavaScript",
            isAccessibleForFree: true,
            offers: { "@type": "Offer", price: 0, priceCurrency: "INR" },
            provider: { "@id": gymId },
          }}
        />
        <PageHeader
          crumbs={[{ name: "Home", href: "/" }, { name: "Calculators", href: "/calculators" }, { name: calc.title }]}
          title={calc.title}
          intro={calc.description}
        />

        <div className="mt-10">
          <CalculatorView slug={calc.slug} />
        </div>

        {related.length > 0 && (
          <section className="mt-20">
            <h2 className="text-xl font-semibold">More {calc.category.toLowerCase()} calculators</h2>
            <div className="mt-5 grid border-t border-line sm:grid-cols-2 sm:gap-x-8 lg:grid-cols-4">
              {related.map((r) => (
                <Link key={r.slug} href={`/calculators/${r.slug}`} className="group flex items-center gap-3 border-b border-line py-4 transition-colors hover:text-brand">
                  <Icon name={r.icon} className="h-5 w-5 shrink-0 text-subtle transition-colors group-hover:text-brand" />
                  <span className="font-semibold">{r.title}</span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
    </>
  );
}
