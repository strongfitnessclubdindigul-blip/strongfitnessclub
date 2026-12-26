import Link from "next/link";
import { Suspense } from "react";
import { asc, eq } from "drizzle-orm";
import { requireRole } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { salaryOverview } from "@/lib/admin/expenses";
import { rateIn } from "@/lib/admin/salary";
import { fmtDateTime, isoDate, roleLabel, rupees } from "@/lib/admin/util";
import { PageTitle } from "@/components/admin/PageTitle";

export const metadata = { title: "Staff & trainers" };

export default function StaffPage() {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-white/5" aria-busy="true" />}>
      <Staff />
    </Suspense>
  );
}

async function Staff() {
  const me = await requireRole("owner");
  const db = await getDb();
  const U = schema.users;
  const E = schema.employees;
  const [people, salaries] = await Promise.all([
    db
      .select({ id: U.id, name: U.name, role: U.role, phone: U.phone, active: U.active, lastLoginAt: U.lastLoginAt, jobTitle: E.jobTitle, photo: E.photo, rates: E.salaryRates })
      .from(U)
      .leftJoin(E, eq(E.userId, U.id))
      .orderBy(asc(U.role), asc(U.name)),
    salaryOverview(),
  ]);
  const month = isoDate().slice(0, 7);
  const monthly = people.filter((p) => p.active).reduce((s, p) => s + rateIn(p.rates ?? [], month), 0);
  const toPay = new Map(salaries.map((s) => [s.id, s.toPay.reduce((t, m) => t + m.left, 0)]));
  const due = [...toPay.values()].reduce((s, v) => s + v, 0);
  const list = [...people].sort((a, b) => Number(b.active) - Number(a.active));

  return (
    <>
      <PageTitle
        title="Staff & trainers"
        sub={`${people.filter((p) => p.active).length} working · ${rupees(monthly)} salary a month${due ? ` · ${rupees(due)} to pay now` : ""}`}
        actions={
          <Link href="/admin/staff/new" className="btn btn-primary">
            + Add a person
          </Link>
        }
      />
      <ul className="grid gap-3 xl:grid-cols-2">
        {list.map((u) => {
          const rate = rateIn(u.rates ?? [], month);
          const left = toPay.get(u.id) ?? 0;
          return (
            <li key={u.id}>
              <Link href={`/admin/staff/${u.id}`} className="flex h-full items-center gap-4 rounded-2xl border border-line bg-card p-4 transition-colors hover:border-white/30">
                <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-full bg-card-2 font-semibold text-brand">
                  {u.photo ? (
                    // eslint-disable-next-line @next/next/no-img-element -- stored data URL
                    <img src={u.photo} alt="" className="h-full w-full object-cover" />
                  ) : (
                    u.name.slice(0, 1).toUpperCase()
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">
                    {u.name} {u.id === me.id && <span className="font-normal text-subtle">(you)</span>}
                  </span>
                  <span className="block text-sm text-muted">
                    {roleLabel[u.role]}
                    {u.jobTitle ? ` · ${u.jobTitle}` : ""}
                    {u.phone ? ` · ${u.phone}` : ""}
                  </span>
                  <span className="block text-sm text-subtle">{!u.active ? "Not working now" : u.role === "helper" ? "No admin login" : `Last sign-in: ${u.lastLoginAt ? fmtDateTime(u.lastLoginAt) : "never"}`}</span>
                </span>
                <span className="shrink-0 text-right text-sm tabular-nums">
                  {rate > 0 && <span className="block">{rupees(rate)}</span>}
                  {left > 0 && <span className="mt-1 block rounded-md bg-amber-400/15 px-2 py-0.5 text-amber-300">Pay {rupees(left)}</span>}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
