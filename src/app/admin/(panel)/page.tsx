import Link from "next/link";
import { Suspense } from "react";
import { can, requireUser } from "@/lib/auth";
import { openDues } from "@/lib/admin/dues";
import { monthMoney, salaryOverview } from "@/lib/admin/expenses";
import { dashboardData } from "@/lib/admin/queries";
import { dueText, fmtDate, fmtMonth, fmtTime, payModeLabel, roleLabel, rupees, statusClass, statusLabel, daysBetween, isoDate } from "@/lib/admin/util";
import { waLink } from "@/lib/admin/notify";
import { dueEnquiries } from "@/lib/admin/bot";
import { PageTitle } from "@/components/admin/PageTitle";

export const metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-white/5" aria-busy="true" />}>
      <Dashboard />
    </Suspense>
  );
}

function Stat({ label, value, sub, tone, href }: { label: string; value: string | number; sub?: string; tone?: "brand"; href?: string }) {
  return (
    <div className={`relative rounded-2xl border p-5 ${href ? "transition-colors hover:border-white/30" : ""} ${tone === "brand" ? "border-brand bg-brand text-ink" : "border-line bg-card"}`}>
      <p className={`text-sm ${tone === "brand" ? "text-ink/75" : "text-muted"}`}>
        {href ? (
          <Link href={href} className="after:absolute after:inset-0">
            {label}
          </Link>
        ) : (
          label
        )}
      </p>
      <p className="mt-1 font-display text-3xl tabular-nums">{value}</p>
      {sub && <p className={`mt-1 text-sm ${tone === "brand" ? "text-ink/75" : "text-subtle"}`}>{sub}</p>}
    </div>
  );
}

function Panel({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-card p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

async function Dashboard() {
  const me = await requireUser();
  const desk = can.runFrontDesk(me.role);
  const owner = can.seeSales(me.role);
  const handlesMoney = can.takePayments(me.role);
  const [d, enquiries, dues, money, salaries] = await Promise.all([
    dashboardData(),
    desk ? dueEnquiries() : [],
    handlesMoney ? openDues() : [],
    owner ? monthMoney(isoDate().slice(0, 7)) : null,
    owner ? salaryOverview() : [],
  ]);
  const dueTotal = dues.reduce((s, r) => s + r.due, 0);
  const lateCount = dues.filter((r) => dueText(r.dueDate, d.today).late).length;
  const toPay = salaries.filter((s) => s.toPay.length);
  const change = d.lastMonthToDate ? Math.round(((d.monthTotal - d.lastMonthToDate) / d.lastMonthToDate) * 100) : null;
  const maxMonth = Math.max(1, ...d.monthly.map((m) => m.total));

  return (
    <>
      <PageTitle
        title={`Hello, ${me.name.split(" ")[0]}`}
        sub={`Today is ${fmtDate(d.today)}.`}
        actions={
          can.editMembers(me.role) ? (
            <Link href="/admin/members/new" className="btn btn-primary">
              + New member
            </Link>
          ) : undefined
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {handlesMoney && <Stat tone="brand" label="Collected today" value={rupees(d.todayTotal)} sub={`${d.todayCount} payment${d.todayCount === 1 ? "" : "s"}`} />}
        {owner && (
          <Stat
            label="Income this month"
            value={rupees(d.monthTotal)}
            sub={change === null ? "No sales last month to compare" : `${change >= 0 ? "▲" : "▼"} ${Math.abs(change)}% vs same days last month`}
          />
        )}
        {money && <Stat label="Spent this month" value={rupees(money.spent)} sub={`${rupees(money.left)} left after expenses`} href="/admin/expenses" />}
        {handlesMoney && <Stat label="Balance to collect" value={rupees(dueTotal)} sub={dues.length ? `${dues.length} part payment${dues.length === 1 ? "" : "s"}${lateCount ? `, ${lateCount} late` : ""}` : "Everyone has paid in full"} href="/admin/payments/dues" />}
        <Stat label="Active members" value={d.activeCount} sub={`${d.totalMembers} on record`} />
        <Stat label="Expiring in 7 days" value={d.expiringSoon.length} sub={`${d.recentlyExpired.length} expired in last 30 days`} />
        <Stat label="New this month" value={d.newThisMonth} />
        <Stat label="Gym visits today" value={d.visitsToday} />
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-4">
          {enquiries.length > 0 && (
            <Panel title={`Enquiries to follow up (${enquiries.length})`} action={<Link href="/admin/enquiries" className="link text-sm">See all</Link>}>
              <ul className="divide-y divide-line">
                {enquiries.slice(0, 5).map((q) => (
                  <li key={q.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                    <span>
                      <span className="font-medium">{q.name ?? q.phone}</span> <span className="text-subtle">{q.interest ?? q.source}</span>
                      {q.wantsCall && <span className="ml-2 rounded-md bg-red-500/15 px-2 py-0.5 text-xs font-semibold text-red-300">Asked for a call</span>}
                    </span>
                    <a href={`tel:${q.phone}`} className="link inline-flex min-h-10 items-center">
                      {q.phone}
                    </a>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          {dues.length > 0 && (
            <Panel title="Balance to collect" action={<Link href="/admin/payments/dues" className="link text-sm">See all</Link>}>
              <ul className="divide-y divide-line">
                {dues.slice(0, 6).map((r) => {
                  const when = dueText(r.dueDate, d.today);
                  return (
                    <li key={r.membershipId} className="flex items-center justify-between gap-3 py-3">
                      <Link href={`/admin/members/${r.memberId}`} className="min-w-0 hover:text-brand">
                        <span className="font-medium">{r.member.name}</span> <span className="text-sm text-subtle">{r.member.code}</span>
                        <span className={`block text-sm ${when.late ? "text-red-300" : "text-amber-300"}`}>
                          {when.text}
                          {r.dueDate ? <span className="text-subtle"> · {fmtDate(r.dueDate)}</span> : null}
                        </span>
                      </Link>
                      <span className="flex shrink-0 items-center gap-3 tabular-nums">
                        {rupees(r.due)}
                        <Link href={`/admin/payments/new?member=${r.memberId}`} className="btn btn-secondary !min-h-10 !px-3 text-sm">
                          Collect
                        </Link>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Panel>
          )}
          <Panel title="Renewals due" action={<Link href="/admin/members?status=expiring" className="link text-sm">See all</Link>}>
            {d.expiringSoon.length === 0 ? (
              <p className="text-sm text-subtle">No memberships end in the next 7 days.</p>
            ) : (
              <ul className="divide-y divide-line">
                {d.expiringSoon.slice(0, 8).map((m) => {
                  const left = daysBetween(d.today, m.endDate!);
                  const wa = waLink(m.phone, `Hi ${m.name}, your Strong Fitness Club membership (${m.code}) ends on ${fmtDate(m.endDate)}. Renew at the front desk or reply here to pay by UPI.`);
                  return (
                    <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <Link href={`/admin/members/${m.id}`} className="min-w-0 hover:text-brand">
                        <span className="font-medium">{m.name}</span> <span className="text-sm text-subtle">{m.code}</span>
                        <span className="block text-sm text-muted">
                          Ends {fmtDate(m.endDate)} · {left === 0 ? "today" : `${left} day${left === 1 ? "" : "s"} left`}
                        </span>
                      </Link>
                      {wa && (
                        <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-secondary !min-h-10 !px-3 text-sm">
                          Remind on WhatsApp
                        </a>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          {owner && (
            <Panel title="Sales by month">
              {d.monthly.length === 0 ? (
                <p className="text-sm text-subtle">Sales will show here after the first payment.</p>
              ) : (
                <ul className="flex h-44 items-end gap-3" aria-label="Monthly sales">
                  {d.monthly.map((m) => (
                    <li key={m.month} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                      <span className="text-xs text-muted tabular-nums">{rupees(m.total)}</span>
                      <span className="w-full max-w-14 rounded-t-md bg-brand" style={{ height: `${Math.max(4, (m.total / maxMonth) * 100)}%` }} />
                      <span className="text-xs text-subtle">{new Date(`${m.month}-15`).toLocaleString("en-IN", { month: "short" })}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          )}

          {handlesMoney && (
            <Panel title="Latest payments" action={<Link href="/admin/payments" className="link text-sm">All payments</Link>}>
              {d.recent.length === 0 ? (
                <p className="text-sm text-subtle">No payments yet.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {d.recent.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                      <Link href={`/admin/members/${p.memberId}`} className="min-w-0 truncate hover:text-brand">
                        {p.name} <span className="text-subtle">· {p.docNo}</span>
                      </Link>
                      <span className={`shrink-0 tabular-nums ${p.voided ? "text-subtle line-through" : ""}`}>
                        {rupees(p.amount)} <span className="text-subtle">{payModeLabel[p.mode]}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          )}
        </div>

        <div className="space-y-4">
          {toPay.length > 0 && (
            <Panel title="Salaries to pay" action={<Link href="/admin/staff" className="link text-sm">All staff</Link>}>
              <ul className="divide-y divide-line text-sm">
                {toPay.map((s) => {
                  const oldest = s.toPay[s.toPay.length - 1];
                  return (
                    <li key={s.id}>
                      <Link href={`/admin/staff/${s.id}`} className="flex min-h-12 items-center justify-between gap-3 py-2 hover:text-brand">
                        <span>
                          <span className="font-medium">{s.name}</span>
                          <span className={`block ${oldest.state === "late" ? "text-red-300" : "text-amber-300"}`}>
                            {s.toPay.length > 1 ? `${s.toPay.length} months` : fmtMonth(oldest.month)}, due {fmtDate(oldest.dueOn)}
                          </span>
                        </span>
                        <span className="tabular-nums">{rupees(s.toPay.reduce((t, m) => t + m.left, 0))}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </Panel>
          )}
          <Panel title="Team today">
            <ul className="divide-y divide-line">
              {d.staff.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="min-w-0">
                    <span className="font-medium">{s.name}</span> <span className="text-subtle">{roleLabel[s.role]}</span>
                  </span>
                  {s.arrived ? (
                    <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
                      {s.arrived.outAt ? `${fmtTime(s.arrived.inAt)} – ${fmtTime(s.arrived.outAt)}` : `Arrived ${fmtTime(s.arrived.inAt)}`}
                    </span>
                  ) : s.firstLoginToday ? (
                    <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-emerald-300">Signed in {fmtTime(s.firstLoginToday)}</span>
                  ) : (
                    <span className="rounded-md bg-white/10 px-2 py-0.5 text-muted">{s.active ? "Not yet" : "Disabled"}</span>
                  )}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-subtle">
              Arrival comes from attendance. “Signed in” means they only opened the admin.{" "}
              {desk && (
                <Link href="/admin/attendance" className="underline underline-offset-4">
                  Open attendance
                </Link>
              )}
            </p>
          </Panel>

          {handlesMoney && d.todayByMode.length > 0 && (
            <Panel title="Today by payment mode">
              <ul className="space-y-2 text-sm">
                {d.todayByMode.map((m) => (
                  <li key={m.mode} className="flex justify-between">
                    <span className="text-muted">{payModeLabel[m.mode]}</span>
                    <span className="tabular-nums">{rupees(m.total)}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          <Panel title="Member strength">
            <div className="grid grid-cols-2 gap-4 text-sm">
              {[
                { t: "Gender", rows: d.genderSplit },
                { t: "Batch", rows: d.batchSplit },
              ].map((g) => (
                <div key={g.t}>
                  <p className="text-subtle">{g.t}</p>
                  <ul className="mt-1 space-y-1">
                    {g.rows.length === 0 && <li className="text-muted">–</li>}
                    {g.rows.map(([k, v]) => (
                      <li key={k} className="flex justify-between gap-2">
                        <span className="capitalize">{k}</span>
                        <span className="tabular-nums">{v}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Panel>

          {d.recentlyExpired.length > 0 && (
            <Panel title="Expired recently" action={<Link href="/admin/members?status=expired" className="link text-sm">See all</Link>}>
              <ul className="space-y-1.5 text-sm">
                {d.recentlyExpired.slice(0, 6).map((m) => (
                  <li key={m.id} className="flex justify-between gap-2">
                    <Link href={`/admin/members/${m.id}`} className="truncate hover:text-brand">
                      {m.name}
                    </Link>
                    <span className={`shrink-0 rounded-md px-2 py-0.5 text-xs ${statusClass.expired}`}>
                      {statusLabel.expired} {fmtDate(m.endDate)}
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}
