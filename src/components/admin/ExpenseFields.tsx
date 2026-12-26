"use client";

import { useState } from "react";
import type { ExtraField, PayMode } from "@/lib/db/schema";
import { ExtraFields, ModeSelect, PhotoInput } from "./FormParts";
import { Field } from "./ui";
import { inputCls } from "./styles";

type Values = { categoryId: number; title: string | null; amount: number; spentOn: string; mode: PayMode; paidTo: string | null; billNo: string | null; billPhoto: string | null; notes: string | null; extra: ExtraField[] | null };

/** Fields of one expense, for adding and editing. */
export function ExpenseFields({ categories, today, d }: { categories: { id: number; name: string }[]; today: string; d?: Values }) {
  const [cat, setCat] = useState(d ? String(d.categoryId) : "");
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Spent on *">
          <select name="categoryId" required value={cat} onChange={(e) => setCat(e.target.value)} className={inputCls}>
            <option value="" disabled>
              Choose
            </option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
            <option value="new">+ New type…</option>
          </select>
        </Field>
        <Field label="Amount (₹) *">
          <input name="amount" type="number" min={1} step="0.01" inputMode="decimal" required defaultValue={d ? d.amount / 100 : undefined} className={inputCls} />
        </Field>
        {cat === "new" && (
          <Field label="Name of the new type *" className="sm:col-span-2">
            <input name="newCategory" required maxLength={60} className={inputCls} />
          </Field>
        )}
        <Field label="Date *">
          <input name="spentOn" type="date" required max={today} defaultValue={d?.spentOn ?? today} className={inputCls} />
        </Field>
        <Field label="Paid by">
          <ModeSelect defaultValue={d?.mode} />
        </Field>
        <Field label="Details" className="sm:col-span-2">
          <input name="title" maxLength={120} defaultValue={d?.title ?? ""} placeholder="e.g. December bill, treadmill belt" className={inputCls} />
        </Field>
      </div>
      <details open={Boolean(d)} className="rounded-xl border border-line">
        <summary className="flex min-h-12 cursor-pointer items-center px-4 text-sm font-semibold text-brand">Bill, paid to, more fields</summary>
        <div className="grid gap-4 border-t border-line p-4 sm:grid-cols-2">
          <Field label="Paid to">
            <input name="paidTo" maxLength={120} defaultValue={d?.paidTo ?? ""} className={inputCls} />
          </Field>
          <Field label="Bill number">
            <input name="billNo" maxLength={60} defaultValue={d?.billNo ?? ""} className={inputCls} />
          </Field>
          <Field label="Notes" className="sm:col-span-2">
            <textarea name="notes" rows={2} maxLength={1000} defaultValue={d?.notes ?? ""} className={inputCls} />
          </Field>
          <div className="sm:col-span-2">
            <PhotoInput name="billPhoto" initial={d?.billPhoto} size={1200} quality={0.7} label="Photo of the bill" />
          </div>
          <div className="sm:col-span-2">
            <ExtraFields initial={d?.extra} hint="e.g. Meter reading, Warranty till, Next service date" />
          </div>
        </div>
      </details>
    </div>
  );
}
