"use server";

import { and, eq, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb, schema } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { extraFrom, isDate, isImage, isMode, money, opt, str } from "@/lib/admin/form";
import { audit } from "@/lib/admin/records";
import { isoDate, rupees } from "@/lib/admin/util";

type Result = { error?: string; ok?: string } | undefined;
const E = schema.expenses;
const C = schema.expenseCategories;

async function categoryByName(name: string) {
  const db = await getDb();
  const same = (await db.select({ id: C.id }).from(C).where(sql`lower(${C.name}) = ${name.toLowerCase()}`).limit(1))[0];
  if (same) return same.id;
  const [c] = await db.insert(C).values({ name, sort: 100 }).returning({ id: C.id });
  return c.id;
}

/** Add (id = null) or change one expense. */
export async function saveExpense(id: number | null, _: Result, f: FormData): Promise<Result> {
  const me = await requireRole("owner");
  const amount = money(f, "amount");
  const spentOn = str(f, "spentOn");
  const mode = str(f, "mode");
  const newType = str(f, "newCategory").slice(0, 60);
  const choice = str(f, "categoryId");
  const billPhoto = str(f, "billPhoto");
  if (!amount || Number.isNaN(amount)) return { error: "Enter the amount." };
  if (!isDate(spentOn) || spentOn > isoDate()) return { error: "The date can't be in the future." };
  if (!isMode(mode)) return { error: "Choose how it was paid." };
  if (choice === "new" && newType.length < 2) return { error: "Type a name for the new expense type." };
  if (billPhoto && !isImage(billPhoto, 900_000)) return { error: "The bill photo could not be read. Please take it again." };
  const db = await getDb();
  const categoryId = choice === "new" ? await categoryByName(newType) : Number(choice);
  const cat = (await db.select({ id: C.id, name: C.name }).from(C).where(eq(C.id, categoryId || 0)).limit(1))[0];
  if (!cat) return { error: "Choose what the money was spent on." };
  const values = { categoryId, amount, spentOn, mode, title: opt(f, "title", 120), paidTo: opt(f, "paidTo", 120), billNo: opt(f, "billNo", 60), billPhoto: billPhoto || null, notes: opt(f, "notes", 1000), extra: extraFrom(f) };
  if (id) {
    const [e] = await db.update(E).set(values).where(eq(E.id, id)).returning({ id: E.id });
    if (!e) return { error: "This expense was deleted." };
    await audit(me.id, "update", "expense", id, { category: cat.name, amount, spentOn });
  } else {
    const [e] = await db.insert(E).values({ ...values, byUser: me.id }).returning({ id: E.id });
    await audit(me.id, "create", "expense", e.id, { category: cat.name, amount, spentOn });
  }
  revalidatePath("/admin", "layout");
  return { ok: `${cat.name}: ${rupees(amount)} saved.` };
}

export async function deleteExpense(id: number, _: Result): Promise<Result> {
  const me = await requireRole("owner");
  const db = await getDb();
  const [e] = await db.delete(E).where(eq(E.id, id)).returning();
  if (!e) return { error: "Already deleted." };
  await audit(me.id, "delete", "expense", id, { categoryId: e.categoryId, title: e.title, amount: e.amount, spentOn: e.spentOn, paidTo: e.paidTo });
  revalidatePath("/admin", "layout");
  redirect(`/admin/expenses?month=${e.spentOn.slice(0, 7)}`);
}

/** Rename, hide or add an expense type. Hidden types keep their old entries. */
export async function saveCategory(id: number | null, _: Result, f: FormData): Promise<Result> {
  const me = await requireRole("owner");
  const name = str(f, "name").slice(0, 60);
  if (name.length < 2) return { error: "Enter a name." };
  const db = await getDb();
  const same = (await db.select({ id: C.id }).from(C).where(and(sql`lower(${C.name}) = ${name.toLowerCase()}`, id ? ne(C.id, id) : undefined)).limit(1))[0];
  if (same) return { error: `“${name}” is already in the list.` };
  if (id) await db.update(C).set({ name, active: f.get("active") === "on" }).where(eq(C.id, id));
  else await db.insert(C).values({ name, sort: 100 });
  await audit(me.id, id ? "update" : "create", "expense_category", id ?? undefined, { name });
  revalidatePath("/admin/expenses");
  return { ok: "Saved." };
}
