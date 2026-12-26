import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { asc, eq } from "drizzle-orm";
import { requireRole } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { fmtDate, isoDate, rupees } from "@/lib/admin/util";
import { deleteExpense, saveExpense } from "../../../_actions/expenses";
import { ActionForm } from "@/components/admin/ActionForm";
import { ExpenseFields } from "@/components/admin/ExpenseFields";
import { PageTitle } from "@/components/admin/PageTitle";

export const metadata = { title: "Expense" };

export default function ExpensePage({ params }: PageProps<"/admin/expenses/[id]">) {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-white/5" aria-busy="true" />}>
      <Expense params={params} />
    </Suspense>
  );
}

async function Expense({ params }: { params: PageProps<"/admin/expenses/[id]">["params"] }) {
  await requireRole("owner");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0 || id > 2147483647) notFound();
  const db = await getDb();
  const C = schema.expenseCategories;
  const [[e], categories] = await Promise.all([db.select().from(schema.expenses).where(eq(schema.expenses.id, id)).limit(1), db.select().from(C).orderBy(asc(C.sort), asc(C.name))]);
  if (!e) notFound();
  return (
    <div className="max-w-3xl">
      <PageTitle
        title={`${categories.find((c) => c.id === e.categoryId)?.name ?? "Expense"}: ${rupees(e.amount)}`}
        sub={fmtDate(e.spentOn)}
        actions={
          <Link href={`/admin/expenses?month=${e.spentOn.slice(0, 7)}`} className="btn btn-secondary">
            Back to expenses
          </Link>
        }
      />
      <div className="space-y-4">
        <section className="rounded-2xl border border-line bg-card p-5">
          <ActionForm action={saveExpense.bind(null, e.id)} submitLabel="Save changes" resetOnSuccess={false}>
            <ExpenseFields categories={categories.filter((c) => c.active || c.id === e.categoryId)} today={isoDate()} d={e} />
          </ActionForm>
        </section>
        {e.billPhoto && (
          <section className="rounded-2xl border border-line bg-card p-5">
            <h2 className="mb-3 font-semibold">Bill</h2>
            {/* eslint-disable-next-line @next/next/no-img-element -- stored data URL */}
            <img src={e.billPhoto} alt="Photo of the bill" className="w-full max-w-lg rounded-lg bg-white" />
          </section>
        )}
        <section className="rounded-2xl border border-line bg-card p-5">
          <h2 className="mb-3 font-semibold">Entered by mistake?</h2>
          <ActionForm action={deleteExpense.bind(null, e.id)} submitLabel="Delete this expense" danger>
            {null}
          </ActionForm>
        </section>
      </div>
    </div>
  );
}
