import Link from "next/link";
import { Suspense } from "react";
import { can, requireUser } from "@/lib/auth";
import { listMembers } from "@/lib/admin/queries";
import { fmtDate, statusClass, statusLabel } from "@/lib/admin/util";
import { PageTitle } from "@/components/admin/PageTitle";
import { inputCls } from "@/components/admin/styles";

export const metadata = { title: "Members" };

const tabs = [
  { v: "all", l: "All" },
  { v: "active", l: "Active" },
  { v: "expiring", l: "Expiring" },
  { v: "expired", l: "Expired" },
  { v: "none", l: "No plan" },
];

export default function MembersPage({ searchParams }: PageProps<"/admin/members">) {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-white/5" aria-busy="true" />}>
      <Members searchParams={searchParams} />
    </Suspense>
  );
}

async function Members({ searchParams }: { searchParams: PageProps<"/admin/members">["searchParams"] }) {
  const me = await requireUser();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const status = typeof sp.status === "string" ? sp.status : "all";
  const rows = await listMembers({ q, status });

  return (
    <>
      <PageTitle
        title="Members"
        sub={`${rows.length} shown`}
        actions={
          can.editMembers(me.role) ? (
            <Link href="/admin/members/new" className="btn btn-primary">
              + New member
            </Link>
          ) : undefined
        }
      />

      <form className="flex flex-col gap-3 sm:flex-row" role="search">
        <input type="hidden" name="status" value={status} />
        <label className="flex-1">
          <span className="sr-only">Search members</span>
          <input name="q" defaultValue={q} placeholder="Search name, mobile or member ID" className={`${inputCls} !mt-0`} />
        </label>
        <button type="submit" className="btn btn-secondary">
          Search
        </button>
      </form>

      <nav aria-label="Filter by status" className="mt-4 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Link
            key={t.v}
            href={`/admin/members?status=${t.v}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
            aria-current={status === t.v ? "page" : undefined}
            className="rounded-md border border-line px-3 py-2 text-sm text-muted transition-colors hover:text-paper aria-[current=page]:border-brand aria-[current=page]:bg-brand aria-[current=page]:font-semibold aria-[current=page]:text-ink"
          >
            {t.l}
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-line p-10 text-center text-muted">
          {q || status !== "all" ? "No members match this search." : "No members yet. Add the first one."}
        </div>
      ) : (
        <ul className="mt-6 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
          {rows.map((m) => (
            <li key={m.id}>
              <Link href={`/admin/members/${m.id}`} className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-white/[0.03]">
                <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-full bg-card-2 font-semibold text-brand">
                  {m.photo ? (
                    // eslint-disable-next-line @next/next/no-img-element -- stored data URL
                    <img src={m.photo} alt="" className="h-full w-full object-cover" />
                  ) : (
                    m.name.slice(0, 1).toUpperCase()
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{m.name}</span>
                  <span className="block text-sm text-subtle">
                    {m.code} · {m.phone}
                    {m.batch ? ` · ${m.batch}` : ""}
                  </span>
                </span>
                <span className="hidden text-right text-sm text-muted sm:block">{m.endDate ? `Till ${fmtDate(m.endDate)}` : "–"}</span>
                <span className={`shrink-0 rounded-md px-2 py-1 text-xs font-semibold ${statusClass[m.status]}`}>{statusLabel[m.status]}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
