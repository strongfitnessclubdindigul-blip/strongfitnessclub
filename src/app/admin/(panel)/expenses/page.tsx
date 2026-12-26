import Link from "next/link";
import { Suspense } from "react";
import { and, asc, desc, eq, gte, lt, sql } from "drizzle-orm";
import { requireRole } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { moneyArchive, monthMoney, monthsBack } from "@/lib/admin/expenses";
import { isMonth } from "@/lib/admin/form";
import { monthRange } from "@/lib/admin/reports";
import { fmtDate, fmtMonth, isoDate, payModeLabel, rupees } from "@/lib/admin/util";
import { saveCategory, saveExpense } from "../../_actions/expenses";
import { ActionForm } from "@/components/admin/ActionForm";
import { ExpenseFields } from "@/components/admin/ExpenseFields";
import { PageTitle } from "@/components/admin/PageTitle";
import { Field } from "@/components/admin/ui";
import { inputCls } from "@/components/admin/styles";

export const metadata = { title: "Inventory & expenses" };

export default function ExpensesPage({ searchParams }: PageProps<"/admin/expenses">) {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-white/5" aria-busy="true" />}>
      <Expenses searchParams={searchParams} />
    </Suspense>
  );
}

const box = "min-w-0 rounded-2xl border border-line bg-card p-5";

async function Expenses({ searchParams }: { searchParams: PageProps<"/admin/expenses">["searchParams"] }) {
  await requireRole("owner");
  const sp = await searchParams;
  const today = isoDate();
  const now = today.slice(0, 7);
  const month = typeof sp.month === "string" && isMonth(sp.month) && sp.month <= now ? sp.month : now;
  const { from, next } = monthRange(month);
  const db = await getDb();
  const E = schema.expenses;
  const C = schema.expenseCategories;
  const [money, last, archive, categories, rows] = await Promise.all([
    monthMoney(month),
    monthMoney(monthsBack(month, 1)),
    moneyArchive(now),
    db.select().from(C).orderBy(asc(C.sort), asc(C.name)),
    db
      .select({ id: E.id, title: E.title, amount: E.amount, spentOn: E.spentOn, mode: E.mode, paidTo: E.paidTo, category: C.name, bill: sql<boolean>`${E.billPhoto} is not null` })
      .from(E)
      .innerJoin(C, eq(C.id, E.categoryId))
      .where(and(gte(E.spentOn, from), lt(E.spentOn, next)))
      .orderBy(desc(E.spentOn), desc(E.id)),
  ]);
  const active = categories.filter((c) => c.active);
  // Bills that were entered last month and are still missing in this one
  const missing = month === now ? last.byCategory.filter((c) => active.some((a) => a.id === c.id) && !money.byCategory.some((x) => x.id === c.id)) : [];
  const types = [...money.byCategory.map((c) => ({ name: c.name, t: c.t })), ...(money.salaries ? [{ name: "Salaries (from Staff & trainers)", t: money.salaries }] : [])].sort((a, b) => b.t - a.t);

  return (
    <>
      <PageTitle
        title="Inventory & expenses"
        sub={`Everything the gym spends, ${fmtMonth(month)}.`}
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

      <dl className="mb-4 grid gap-3 sm:grid-cols-3">
        {(
          [
            ["Total income", money.income, last.income, "text-paper"],
            ["Total spent", money.spent, last.spent, "text-paper"],
            [money.left < 0 ? "Loss" : "Left after expenses", money.left, last.left, money.left < 0 ? "text-red-300" : "text-emerald-300"],
          ] as const
        ).map(([k, v, before, tone]) => (
          <div key={k} className="rounded-2xl border border-line bg-card p-5">
            <dt className="text-sm text-muted">{k}</dt>
            <dd className={`mt-1 font-display text-3xl tabular-nums ${tone}`}>{rupees(v)}</dd>
            <dd className="text-sm text-subtle">{rupees(before)} last month</dd>
          </div>
        ))}
      </dl>

      {missing.length > 0 && (
        <p className="mb-4 rounded-xl bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
          Not entered yet this month: {missing.map((m) => `${m.name} (${rupees(m.t)} last month)`).join(", ")}.
        </p>
      )}

      <div className="grid items-start gap-4 xl:grid-cols-[1.35fr_1fr]">
        <div className="min-w-0 space-y-4">
          <section className={box}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="font-semibold">Expenses in {fmtMonth(month)}</h2>
              <a href={`/admin/expenses/export?month=${month}`} className="link text-sm">
                Download
              </a>
            </div>
            {rows.length === 0 ? (
              <p className="text-sm text-subtle">Nothing entered for this month.</p>
            ) : (
              <ul className="divide-y divide-line">
                {rows.map((r) => (
                  <li key={r.id}>
                    <Link href={`/admin/expenses/${r.id}`} className="flex min-h-14 items-center justify-between gap-3 py-2.5 hover:text-brand">
                      <span className="min-w-0">
                        <span className="block font-medium">
                          {r.category}
                          {r.title ? <span className="font-normal text-muted">: {r.title}</span> : null}
                        </span>
                        <span className="block text-sm text-subtle">
                          {fmtDate(r.spentOn)} · {payModeLabel[r.mode]}
                          {r.paidTo ? ` · ${r.paidTo}` : ""}
                          {r.bill ? " · bill photo" : ""}
                        </span>
                      </span>
                      <span className="shrink-0 font-medium tabular-nums">{rupees(r.amount)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={box}>
            <h2 className="mb-3 font-semibold">Income and expenses, last 12 months</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm tabular-nums">
                <thead className="text-subtle">
                  <tr>
                    {["Month", "Income", "Spent", "Left"].map((h, i) => (
                      <th key={h} className={`py-2 font-medium ${i ? "pl-3 text-right" : "text-left"}`}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {archive.map((a) => (
                    <tr key={a.month} className={`border-t border-line ${a.month === month ? "font-semibold" : ""}`}>
                      <td className="py-1">
                        <Link href={`/admin/expenses?month=${a.month}`} className="inline-flex min-h-10 items-center whitespace-nowrap hover:text-brand">
                          {fmtMonth(a.month)}
                        </Link>
                      </td>
                      <td className="pl-3 text-right">{rupees(a.income)}</td>
                      <td className="pl-3 text-right">{rupees(a.spent)}</td>
                      <td className={`pl-3 text-right ${a.left < 0 ? "text-red-300" : "text-emerald-300"}`}>{rupees(a.left)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-line font-semibold">
                    <td className="py-2.5">Total</td>
                    <td className="pl-3 text-right">{rupees(archive.reduce((s, a) => s + a.income, 0))}</td>
                    <td className="pl-3 text-right">{rupees(archive.reduce((s, a) => s + a.spent, 0))}</td>
                    <td className="pl-3 text-right">{rupees(archive.reduce((s, a) => s + a.left, 0))}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        </div>

        <div className="min-w-0 space-y-4 max-xl:order-first">
          <section className={box}>
            <h2 className="font-semibold">Add an expense</h2>
            <p className="mt-1 mb-4 text-sm text-subtle">Staff salaries are counted from Staff &amp; trainers. Don&apos;t enter them again here.</p>
            <ActionForm action={saveExpense.bind(null, null)} submitLabel="Save expense">
              <ExpenseFields categories={active} today={today} />
            </ActionForm>
          </section>

          <section className={box}>
            <h2 className="mb-3 font-semibold">Where the money went</h2>
            {types.length === 0 ? (
              <p className="text-sm text-subtle">Nothing yet.</p>
            ) : (
              <ul className="space-y-3 text-sm">
                {types.map((t) => (
                  <li key={t.name}>
                    <span className="flex justify-between gap-3">
                      <span>{t.name}</span>
                      <span className="tabular-nums">{rupees(t.t)}</span>
                    </span>
                    <span aria-hidden className="mt-1 block h-2 rounded-r-sm bg-brand" style={{ width: `${Math.max(1.5, (t.t / types[0].t) * 100)}%` }} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <details className="rounded-2xl border border-line bg-card">
            <summary className="flex min-h-14 cursor-pointer items-center px-5 font-semibold text-brand">Expense types ({active.length})</summary>
            <div className="space-y-5 border-t border-line p-5">
              <ActionForm action={saveCategory.bind(null, null)} submitLabel="Add type">
                <Field label="New type">
                  <input name="name" required maxLength={60} className={inputCls} />
                </Field>
              </ActionForm>
              <ul className="divide-y divide-line">
                {categories.map((c) => (
                  <li key={c.id}>
                    <details>
                      <summary className="flex min-h-12 cursor-pointer items-center text-sm">
                        {c.name} {!c.active && <span className="ml-2 text-subtle">(hidden)</span>}
                      </summary>
                      <div className="pb-4">
                        <ActionForm action={saveCategory.bind(null, c.id)} submitLabel="Save" resetOnSuccess={false}>
                          <Field label="Name">
                            <input name="name" required maxLength={60} defaultValue={c.name} className={inputCls} />
                          </Field>
                          <label className="flex min-h-11 items-center gap-3 text-sm">
                            <input type="checkbox" name="active" defaultChecked={c.active} className="h-5 w-5 accent-[#ffc72c]" />
                            Show in the list
                          </label>
                        </ActionForm>
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
            </div>
          </details>
        </div>
      </div>
    </>
  );
}
