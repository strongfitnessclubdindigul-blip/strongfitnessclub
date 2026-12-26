import Link from "next/link";

/** Tabs at the top of a member's pages. */
export function MemberTabs({ id, active }: { id: number; active: "overview" | "workout" }) {
  return (
    <nav aria-label="Member sections" className="mb-5 flex gap-1 border-b border-line">
      {(
        [
          ["overview", "Overview", `/admin/members/${id}`],
          ["workout", "Workout plan", `/admin/members/${id}/workout`],
        ] as const
      ).map(([k, label, href]) => (
        <Link key={k} href={href} aria-current={active === k ? "page" : undefined} className="-mb-px inline-flex min-h-12 items-center border-b-2 border-transparent px-4 text-muted hover:text-paper aria-[current=page]:border-brand aria-[current=page]:font-semibold aria-[current=page]:text-paper">
          {label}
        </Link>
      ))}
    </nav>
  );
}
