import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { can, requireUser } from "@/lib/auth";
import { openDues } from "@/lib/admin/dues";
import { waLink } from "@/lib/admin/notify";
import { dueText, fmtDate, isoDate, rupees } from "@/lib/admin/util";
import { PageTitle } from "@/components/admin/PageTitle";

export const metadata = { title: "Balance to collect" };

export default function DuesPage() {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-white/5" aria-busy="true" />}>
      <Dues />
    </Suspense>
  );
}

async function Dues() {
  const me = await requireUser();
  if (!can.takePayments(me.role)) redirect("/admin?denied=1");
  const today = isoDate();
  const rows = (await openDues()).map((r) => ({ ...r, when: dueText(r.dueDate, today) }));
  const sum = (x: typeof rows) => x.reduce((s, r) => s + r.due, 0);
  const late = rows.filter((r) => r.when.late);
  const people = new Set(rows.map((r) => r.memberId)).size;

  return (
    <>
      <PageTitle
        title="Balance to collect"
        sub={rows.length ? `${rupees(sum(rows))} from ${people} member${people === 1 ? "" : "s"}${late.length ? `, ${rupees(sum(late))} is late` : ""}.` : "Nobody owes anything."}
        actions={
          <>
            <Link href="/admin/payments/new" className="btn btn-primary">
              + Add payment
            </Link>
            {me.role === "owner" && (
              <a href="/admin/reports/export?type=dues" className="btn btn-secondary">
                Download Excel (CSV)
              </a>
            )}
          </>
        }
      />
      <ul className="space-y-3">
        {rows.map((r) => {
          const wa = waLink(r.member.phone, `Hi ${r.member.name}, a gentle reminder from Strong Fitness Club: ${rupees(r.due)} is pending for your ${r.planName} plan (${r.member.code})${r.dueDate ? `, due on ${fmtDate(r.dueDate)}` : ""}. Please pay at the front desk. Thank you!`);
          return (
            <li key={r.membershipId} className={`flex flex-col gap-4 rounded-2xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between ${r.when.late ? "border-red-400/40" : "border-line"}`}>
              <div className="min-w-0">
                <Link href={`/admin/members/${r.memberId}`} className="font-semibold hover:text-brand">
                  {r.member.name} <span className="font-normal text-subtle">{r.member.code}</span>
                </Link>
                <p className="text-sm text-muted">
                  {r.planName}, {fmtDate(r.startDate)} to {fmtDate(r.endDate)}
                </p>
                <p className="mt-1 text-sm text-subtle tabular-nums">
                  Price {rupees(r.price)}, paid {rupees(r.paid)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                <div className="mr-1 sm:text-right">
                  <p className="font-display text-xl tabular-nums">{rupees(r.due)}</p>
                  <p className={`text-sm ${r.when.late ? "text-red-300" : "text-amber-300"}`}>
                    {r.dueDate ? `${fmtDate(r.dueDate)} · ` : ""}
                    {r.when.text}
                  </p>
                </div>
                {wa && (
                  <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-secondary !min-h-11 !px-4 text-sm">
                    Remind
                  </a>
                )}
                <Link href={`/admin/payments/new?member=${r.memberId}`} className="btn btn-primary !min-h-11 !px-4 text-sm">
                  Collect
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
