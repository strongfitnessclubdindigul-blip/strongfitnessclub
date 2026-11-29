import Link from "next/link";
import { breadcrumbLd, type Crumb } from "@/lib/seo";
import { JsonLd } from "./JsonLd";

/**
 * Shared header for inner pages: visible breadcrumb trail, one H1, a short intro.
 * The same trail is emitted as BreadcrumbList JSON-LD for search engines.
 */
export function PageHeader({
  crumbs,
  title,
  intro,
  aside,
  compact = false,
}: {
  crumbs: Crumb[];
  title: React.ReactNode;
  intro?: React.ReactNode;
  aside?: React.ReactNode;
  compact?: boolean;
}) {
  return (
    <header className={compact ? "pt-24 sm:pt-28" : "pt-28 sm:pt-36"}>
      <JsonLd data={breadcrumbLd(crumbs)} />
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap items-center gap-x-2 text-sm text-subtle">
          {crumbs.map((c, i) => (
            <li key={c.name} className="flex items-center gap-2">
              {i > 0 && <span aria-hidden>/</span>}
              {c.href ? (
                <Link href={c.href} className="underline-offset-4 hover:text-paper hover:underline">
                  {c.name}
                </Link>
              ) : (
                <span aria-current="page" className="text-muted">
                  {c.name}
                </span>
              )}
            </li>
          ))}
        </ol>
      </nav>
      <div className="mt-5 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="max-w-3xl">
          <h1 className={`font-display ${compact ? "text-3xl sm:text-4xl lg:text-[2.8rem]" : "text-[2.4rem] sm:text-5xl lg:text-[3.6rem]"}`}>{title}</h1>
          {intro && <p className="mt-4 text-lg text-muted">{intro}</p>}
        </div>
        {aside && <div className="shrink-0">{aside}</div>}
      </div>
    </header>
  );
}
