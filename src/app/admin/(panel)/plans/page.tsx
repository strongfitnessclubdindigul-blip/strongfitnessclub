import { Suspense } from "react";
import { asc } from "drizzle-orm";
import { requireRole } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { rupees } from "@/lib/admin/util";
import { savePlan } from "../../_actions/manage";
import { PageTitle } from "@/components/admin/PageTitle";
import { ActionForm } from "@/components/admin/ActionForm";
import { Field } from "@/components/admin/ui";
import { inputCls } from "@/components/admin/styles";

export const metadata = { title: "Plans & prices" };

export default function PlansPage() {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-white/5" aria-busy="true" />}>
      <Plans />
    </Suspense>
  );
}

function PlanFields({ p }: { p?: { name: string; months: number; price: number; kind: string; active: boolean; sort: number } }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Plan name">
          <input name="name" required defaultValue={p?.name} className={inputCls} />
        </Field>
        <Field label="Type">
          <select name="kind" defaultValue={p?.kind ?? "membership"} className={inputCls}>
            <option value="membership">Gym membership</option>
            <option value="pt">Personal training</option>
          </select>
        </Field>
        <Field label="Length (months)">
          <input name="months" type="number" min={1} max={36} required defaultValue={p?.months ?? 1} className={inputCls} />
        </Field>
        <Field label="Price (₹)">
          <input name="price" type="number" min={0} step={1} required defaultValue={p ? p.price / 100 : undefined} className={inputCls} />
        </Field>
        <Field label="Order in lists">
          <input name="sort" type="number" defaultValue={p?.sort ?? 10} className={inputCls} />
        </Field>
      </div>
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" name="active" defaultChecked={p?.active ?? true} className="h-5 w-5 accent-[#ffc72c]" />
        Available for sale
      </label>
    </>
  );
}

async function Plans() {
  await requireRole("owner");
  const db = await getDb();
  const plans = await db.select().from(schema.plans).orderBy(asc(schema.plans.sort), asc(schema.plans.id));

  return (
    <>
      <PageTitle title="Plans & prices" sub="Changes apply to new sales. Existing memberships keep the price they were sold at." />
      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <ul className="space-y-3">
          {plans.map((p) => (
            <li key={p.id}>
              <details className="group rounded-2xl border border-line bg-card">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 [&::-webkit-details-marker]:hidden">
                  <span>
                    <span className="font-semibold">{p.name}</span>
                    <span className="block text-sm text-subtle">
                      {p.months} month{p.months > 1 ? "s" : ""} · {p.kind === "pt" ? "Personal training" : "Gym membership"}
                      {!p.active && " · Hidden"}
                    </span>
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="font-display text-xl tabular-nums">{rupees(p.price)}</span>
                    <span aria-hidden className="text-brand transition-transform group-open:rotate-45">
                      +
                    </span>
                  </span>
                </summary>
                <div className="border-t border-line p-5">
                  <ActionForm action={savePlan.bind(null, p.id)} submitLabel="Save plan" resetOnSuccess={false}>
                    <PlanFields p={p} />
                  </ActionForm>
                </div>
              </details>
            </li>
          ))}
        </ul>
        <section className="h-fit rounded-2xl border border-line bg-card p-5">
          <h2 className="mb-4 font-semibold">Add a plan</h2>
          <ActionForm action={savePlan.bind(null, null)} submitLabel="Add plan">
            <PlanFields />
          </ActionForm>
          <p className="mt-4 text-xs text-subtle">These prices are used in the admin and by the WhatsApp chatbot. The public website has its own price list, so change both.</p>
        </section>
      </div>
    </>
  );
}
