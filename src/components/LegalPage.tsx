import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { PageHeader } from "./PageHeader";

export function LegalPage({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  return (
    <>
      <Navbar />
      <main id="main" className="container-x pb-24">
        <PageHeader crumbs={[{ name: "Home", href: "/" }, { name: title }]} title={title} intro={intro} />
        <div className="mt-12 max-w-3xl border-t border-line pt-10">{children}</div>
      </main>
      <Footer />
    </>
  );
}
