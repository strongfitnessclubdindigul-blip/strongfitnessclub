import Link from "next/link";
import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { monthMoney } from "@/lib/admin/expenses";
import { monthReport } from "@/lib/admin/reports";
import { waLink } from "@/lib/admin/notify";
import { dueText, fmtDate, isoDate, payModeLabel, roleLabel, rupees } from "@/lib/admin/util";
import { PageTitle } from "@/components/admin/PageTitle";
import { inputCls } from "@/components/admin/styles";

export const metadata = { title: "Reports" };

export default function ReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-white/5" aria-busy="true" />}>
      <Reports searchParams={searchParams} />
    </Suspense>
  );
}

function Box({ title, note, children, action }: { title: string; note?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="min-w-0 rounded-2xl border border-line bg-card p-5">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">{title}</h2>
          {note && <p className="text-sm text-subtle">{note}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function Rows({ rows }: { rows: { k: string; n: number; total: number }[] }) {
  if (!rows.length) return <p className="text-sm text-subtle">Nothing this month.</p>;
  return (
    <ul className="divide-y divide-line text-sm">
      {rows.map((r) => (
        <li key={r.k} className="flex justify-between gap-3 py-2">
          <span>
            {r.k} <span className="text-subtle">({r.n})</span>
          </span>
          <span className="tabular-nums">{rupees(r.total)}</span>
        </li>
      ))}
    </ul>
  );
}

function Table({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-subtle">
          <tr>
            {head.map((h, i) => (
              <th key={h} className={`py-2 font-medium whitespace-nowrap ${i ? "pl-4 text-right" : "text-left"}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r[0]} className="border-t border-line">
              {r.map((c, i) => (
                <td key={head[i]} className={`py-2.5 whitespace-nowrap ${i ? "pl-4 text-right tabular-nums" : ""}`}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const hour12 = (h: number) => `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`;
const clock = (t: string | null) => {
  if (!t) return "–";
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};

async function Reports({ searchParams }: { searchParams: PageProps<"/admin/reports">["searchParams"] }) {
  await requireRole("owner");
  const sp = await searchParams;
  const now = isoDate().slice(0, 7);
  const month = typeof sp.month === "string" && /^20\d{2}-(0[1-9]|1[0-2])$/.test(sp.month) && sp.month <= now ? sp.month : now;
  const [r, money] = await Promise.all([monthReport(month), monthMoney(month)]);
  const visits = r.visitsByDay.reduce((s, d) => s + d.n, 0);
  const peak = Math.max(1, ...r.visitsByHour.map((h) => h.n));
  const dueTotal = r.dues.reduce((s, d) => s + d.due, 0);
  const csv = (type: string, label = "Download") => (
    <a href={`/admin/reports/export?type=${type}&month=${month}`} className="link shrink-0 text-sm">
      {label}
    </a>
  );

  return (
    <>
      <PageTitle
        title="Reports"
        sub={`${fmtDate(r.from)} to ${fmtDate(month === now ? isoDate() : r.to)}`}
        actions={
          <form method="get" className="flex items-end gap-2">
            <label>
              <span className="text-sm font-medium text-muted">Month</span>
              <input key={month} type="month" name="month" max={now} defaultValue={month} pattern="20\d\d-\d\d" className={inputCls} />
            </label>
            <button type="submit" className="btn btn-secondary">
              Show
            </button>
          </form>
        }
      />

      <dl className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        {[
          ["Sales", rupees(r.total), `${r.count} payments`],
          ["Spent", rupees(money.spent), "expenses and salaries"],
          [money.left < 0 ? "Loss" : "Left after expenses", rupees(money.left), ""],
          ["New members", r.joined, ""],
          ["Renewed", r.ended ? `${Math.round((r.renewed / r.ended) * 100)}%` : "–", r.ended ? `${r.renewed} of ${r.ended} plans that ended` : "No plans ended"],
          ["Gym visits", visits, r.visitsByDay.length ? `about ${Math.round(visits / r.visitsByDay.length)} a day` : ""],
          ["Balance to collect", rupees(dueTotal), `${r.dues.length} members, as of today`],
        ].map(([k, v, s]) => (
          <div key={k} className="rounded-2xl border border-line bg-card p-4">
            <dt className="text-sm text-muted">{k}</dt>
            <dd className="mt-1 font-display text-2xl tabular-nums">{v}</dd>
            {s && <dd className="text-sm text-subtle">{s}</dd>}
          </div>
        ))}
      </dl>

      <div className="grid gap-4 lg:grid-cols-3">
        <Box title="Sales by plan" action={<Link href="/admin/payments" className="link text-sm">Payments</Link>}>
          <Rows rows={r.byKind.map((x) => ({ k: x.plan, n: x.n, total: x.total }))} />
        </Box>
        <Box title="Sales by payment mode">
          <Rows rows={r.byMode.map((x) => ({ k: payModeLabel[x.mode], n: x.n, total: x.total }))} />
        </Box>
        <Box title="Collected by">
          <Rows rows={r.byStaff.map((x) => ({ k: x.name, n: x.n, total: x.total }))} />
        </Box>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Box title="Trainer performance" note="Personal training filled in the sheets this month.">
          {r.trainers.length === 0 ? (
            <p className="text-sm text-subtle">No trainers yet.</p>
          ) : (
            <Table head={["Trainer", "Clients", "Sessions", "Days absent", "Body checks", "PT sales"]} rows={r.trainers.map((t) => [t.active ? t.name : `${t.name} (disabled)`, t.clients, t.held, t.absent, t.checks, rupees(t.sales)])} />
          )}
        </Box>
        <Box title="Team attendance" action={csv("team")}>
          {r.team.length === 0 ? <p className="text-sm text-subtle">No staff yet.</p> : <Table head={["Name", "Role", "Days present", "Usual arrival"]} rows={r.team.map((t) => [t.name, roleLabel[t.role], t.days, clock(t.avgIn)])} />}
        </Box>

        <Box title="Busy hours" note="Members checking in, by hour." action={csv("attendance", "Download visits")}>
          {r.visitsByHour.length === 0 ? (
            <p className="text-sm text-subtle">No check-ins this month.</p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {r.visitsByHour.map((h) => (
                <li key={h.hour} className="grid grid-cols-[3.5rem_1fr_2.5rem] items-center gap-2">
                  <span className="text-muted">{hour12(h.hour)}</span>
                  <span className="h-3 rounded-r-sm bg-brand" style={{ width: `${Math.max(1.5, (h.n / peak) * 100)}%` }} />
                  <span className="text-right tabular-nums">{h.n}</span>
                </li>
              ))}
            </ul>
          )}
        </Box>

        <Box title="Balance to collect" note="Everything billed minus everything paid, as of today." action={csv("dues")}>
          {r.dues.length === 0 ? (
            <p className="text-sm text-subtle">Nobody owes anything.</p>
          ) : (
            <ul className="max-h-96 divide-y divide-line overflow-y-auto text-sm">
              {r.dues.map((d) => {
                const wa = waLink(d.phone, `Hi ${d.name}, a gentle reminder from Strong Fitness Club: ${rupees(d.due)} is pending on your membership (${d.code}). Please pay at the front desk. Thank you!`);
                return (
                  <li key={d.id} className="flex items-center justify-between gap-3 py-2.5">
                    <Link href={`/admin/members/${d.id}`} className="min-w-0 hover:text-brand">
                      <span className="font-medium">{d.name}</span> <span className="text-subtle">{d.code}</span>
                      <span className={`block ${dueText(d.dueDate, isoDate()).late ? "text-red-300" : "text-subtle"}`}>{dueText(d.dueDate, isoDate()).text}</span>
                    </Link>
                    <span className="flex items-center gap-3">
                      <span className="tabular-nums">{rupees(d.due)}</span>
                      {wa && (
                        <a href={wa} target="_blank" rel="noopener noreferrer" className="link">
                          Remind
                        </a>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Box>
      </div>
      <p className="mt-4 text-sm text-muted">
        Full member list for Excel: {csv("members", "Download all members")}
      </p>
    </>
  );
}
