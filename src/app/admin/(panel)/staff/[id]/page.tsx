import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { requireRole } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { rateIn, salaryKinds, salaryMonths } from "@/lib/admin/salary";
import { fmtDate, fmtMonth, isoDate, payModeLabel, roleLabel, rupees } from "@/lib/admin/util";
import { resetStaffPassword } from "../../../_actions/manage";
import { deleteSalaryPayment, paySalary, saveSalary, updateStaff } from "../../../_actions/staff";
import { ActionForm } from "@/components/admin/ActionForm";
import { ModeSelect } from "@/components/admin/FormParts";
import { PageTitle } from "@/components/admin/PageTitle";
import { SalaryDay, StaffFields } from "@/components/admin/StaffFields";
import { Field } from "@/components/admin/ui";
import { inputCls } from "@/components/admin/styles";

export const metadata = { title: "Staff member" };

export default function StaffMemberPage({ params }: PageProps<"/admin/staff/[id]">) {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-white/5" aria-busy="true" />}>
      <StaffMember params={params} />
    </Suspense>
  );
}

const box = "rounded-2xl border border-line bg-card p-5";
const states = { paid: ["Paid", "text-emerald-300"], running: ["Not due yet", "text-subtle"], soon: ["Due soon", "text-amber-300"], late: ["Late", "text-red-300"] } as const;

async function StaffMember({ params }: { params: PageProps<"/admin/staff/[id]">["params"] }) {
  const me = await requireRole("owner");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0 || id > 2147483647) notFound();
  const db = await getDb();
  const U = schema.users;
  const A = schema.attendance;
  const today = isoDate();
  const month = today.slice(0, 7);
  const [[u], [e], pays, [days]] = await Promise.all([
    db.select({ id: U.id, name: U.name, email: U.email, phone: U.phone, role: U.role, active: U.active }).from(U).where(eq(U.id, id)).limit(1),
    db.select().from(schema.employees).where(eq(schema.employees.userId, id)).limit(1),
    db.select().from(schema.salaryPayments).where(eq(schema.salaryPayments.userId, id)).orderBy(desc(schema.salaryPayments.paidOn), desc(schema.salaryPayments.id)),
    db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(A).where(and(eq(A.userId, id), gte(A.day, `${month}-01`))),
  ]);
  if (!u) notFound();
  const rates = e?.salaryRates ?? [];
  const months = salaryMonths({ salaryRates: rates, salaryDay: e?.salaryDay ?? null, leftOn: e?.leftOn ?? null }, pays, today);
  const next = [...months].reverse().find((m) => m.left > 0);
  const sum = (kinds: string[]) => pays.filter((p) => kinds.includes(p.kind)).reduce((s, p) => s + p.amount, 0);
  const owed = months.filter((m) => m.state === "late" || m.state === "soon").reduce((s, m) => s + m.left, 0);

  return (
    <>
      <PageTitle
        title={u.name}
        sub={[roleLabel[u.role], e?.jobTitle, u.phone, e?.joinedOn ? `joined ${fmtDate(e.joinedOn)}` : null, e?.leftOn ? `left ${fmtDate(e.leftOn)}` : null, u.active ? null : "not working now"].filter(Boolean).join(" · ")}
        actions={
          <Link href="/admin/staff" className="btn btn-secondary">
            All staff
          </Link>
        }
      />

      <dl className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-5">
        {[
          ["Monthly salary", rupees(rateIn(rates, month)), e?.salaryDay ? `paid on day ${e.salaryDay} of the next month` : ""],
          ["To pay now", rupees(owed), next ? `next: ${fmtMonth(next.month)}, ${fmtDate(next.dueOn)}` : ""],
          ["Total salary paid", rupees(sum(["salary", "advance"])), `${new Set(pays.filter((p) => p.kind === "salary").map((p) => p.month)).size} months`],
          ["Bonus and rewards", rupees(sum(["bonus", "incentive"])), ""],
          ["Came this month", `${days.n} day${days.n === 1 ? "" : "s"}`, "from attendance"],
        ].map(([k, v, s]) => (
          <div key={k} className="rounded-2xl border border-line bg-card p-4">
            <dt className="text-sm text-muted">{k}</dt>
            <dd className="mt-1 font-display text-xl tabular-nums sm:text-2xl">{v}</dd>
            {s && <dd className="text-sm text-subtle">{s}</dd>}
          </div>
        ))}
      </dl>

      <div className="grid items-start gap-4 xl:grid-cols-[1.35fr_1fr]">
        <div className="min-w-0 space-y-4">
          <section className={box}>
            <h2 className="mb-3 font-semibold">Salary month by month</h2>
            {months.length === 0 ? (
              <p className="text-sm text-subtle">Set the monthly salary to start tracking.</p>
            ) : (
              <div className="relative max-h-96 overflow-auto">
                <table className="w-full text-sm">
                  <thead className="text-subtle">
                    <tr>
                      {["Month", "Salary", "Paid", "Bonus", "Left", ""].map((h, i) => (
                        <th key={i} className={`py-2 font-medium ${i ? "pl-3 text-right" : "text-left"}`}>
                          {h || <span className="sr-only">Status</span>}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="tabular-nums">
                    {months.map((m) => (
                      <tr key={m.month} className="border-t border-line">
                        <td className="py-2.5 whitespace-nowrap">{fmtMonth(m.month)}</td>
                        <td className="py-2.5 pl-3 text-right">{rupees(m.salary)}</td>
                        <td className="py-2.5 pl-3 text-right">{rupees(m.paid)}</td>
                        <td className="py-2.5 pl-3 text-right">{m.extra ? rupees(m.extra) : "–"}</td>
                        <td className="py-2.5 pl-3 text-right">{rupees(m.left)}</td>
                        <td className={`py-2.5 pl-3 text-right whitespace-nowrap ${states[m.state][1]}`}>{states[m.state][0]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className={box}>
            <h2 className="mb-3 font-semibold">Payments to {u.name}</h2>
            {pays.length === 0 ? (
              <p className="text-sm text-subtle">No payments yet.</p>
            ) : (
              <ul className="max-h-[28rem] divide-y divide-line overflow-y-auto text-sm">
                {pays.map((p) => (
                  <li key={p.id} className="py-2.5">
                    <div className="flex justify-between gap-3">
                      <span>
                        <span className="font-medium">{salaryKinds[p.kind].split(" (")[0]}</span> for {fmtMonth(p.month)}
                        <span className="block text-subtle">
                          {fmtDate(p.paidOn)} · {payModeLabel[p.mode]}
                          {p.settles ? " · month settled" : ""}
                          {p.note ? ` · ${p.note}` : ""}
                        </span>
                      </span>
                      <span className="shrink-0 font-medium tabular-nums">{rupees(p.amount)}</span>
                    </div>
                    <details className="mt-1">
                      <summary className="cursor-pointer text-xs text-subtle hover:text-paper">Entered by mistake?</summary>
                      <div className="mt-2">
                        <ActionForm action={deleteSalaryPayment.bind(null, u.id, p.id)} submitLabel="Delete this entry" danger>
                          {null}
                        </ActionForm>
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h2 className="mb-3 font-semibold">Details</h2>
            <ActionForm key={u.role} action={updateStaff.bind(null, u.id)} submitLabel="Save details" resetOnSuccess={false}>
              <StaffFields d={{ ...e, ...u }} today={today} />
              <label className="flex min-h-11 items-center gap-3">
                <input type="checkbox" name="active" defaultChecked={u.active} className="h-5 w-5 accent-[#ffc72c]" />
                Working here (untick to block sign-in immediately)
              </label>
            </ActionForm>
          </section>
        </div>

        <div className="min-w-0 space-y-4">
          <section className={box}>
            <h2 className="mb-4 font-semibold">Pay salary or bonus</h2>
            <ActionForm action={paySalary.bind(null, u.id)} submitLabel="Save payment">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="What is it?" className="sm:col-span-2">
                  <select name="kind" className={inputCls}>
                    {Object.entries(salaryKinds).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="For the month">
                  <input name="month" type="month" required defaultValue={next?.month ?? month} pattern="20\d\d-\d\d" className={inputCls} />
                </Field>
                <Field label="Amount (₹)">
                  <input name="amount" type="number" min={1} step="0.01" inputMode="decimal" required defaultValue={next ? next.left / 100 : undefined} className={inputCls} />
                </Field>
                <Field label="Paid on">
                  <input name="paidOn" type="date" required max={today} defaultValue={today} className={inputCls} />
                </Field>
                <Field label="Paid by">
                  <ModeSelect />
                </Field>
                <Field label="Note" className="sm:col-span-2">
                  <input name="note" maxLength={200} placeholder="e.g. 2 days leave, Pongal bonus" className={inputCls} />
                </Field>
              </div>
              <label className="flex min-h-11 items-start gap-3 text-sm">
                <input type="checkbox" name="settles" className="mt-0.5 h-5 w-5 shrink-0 accent-[#ffc72c]" />
                This is the full salary for the month, even if it is less (leave or joined mid-month)
              </label>
            </ActionForm>
          </section>

          <section className={box}>
            <h2 className="mb-1 font-semibold">Monthly salary</h2>
            <p className="mb-4 text-sm text-subtle">{rates.length ? rates.map((r) => `${rupees(r.amount)} from ${fmtMonth(r.from)}`).join(", ") : "Not set yet."}</p>
            <ActionForm action={saveSalary.bind(null, u.id)} submitLabel="Save salary">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Amount a month (₹)">
                  <input name="salary" type="number" min={0} step="0.01" inputMode="decimal" required defaultValue={rates.length ? rateIn(rates, month) / 100 : undefined} className={inputCls} />
                </Field>
                <Field label="From the month" hint="Earlier months keep the old salary.">
                  <input name="from" type="month" required defaultValue={month} pattern="20\d\d-\d\d" className={inputCls} />
                </Field>
                <SalaryDay value={e?.salaryDay} />
              </div>
            </ActionForm>
          </section>

          {u.id !== me.id && u.role !== "helper" && (
            <section className={box}>
              <h2 className="font-semibold">Password</h2>
              <p className="mt-1 mb-3 text-sm text-muted">Forgot their password? Create a new temporary one.</p>
              <ActionForm action={resetStaffPassword.bind(null, u.id)} submitLabel="Reset password" pendingLabel="Resetting…" danger resetOnSuccess={false}>
                {null}
              </ActionForm>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
