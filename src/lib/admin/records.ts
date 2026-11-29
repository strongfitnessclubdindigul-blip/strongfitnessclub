import "server-only";
import { sql } from "drizzle-orm";
import { getDb, schema } from "../db";

/** Atomic running number (member IDs, invoice numbers). Safe under concurrent requests. */
export async function nextNumber(key: string) {
  const db = await getDb();
  const res = await db
    .insert(schema.counters)
    .values({ key, value: 1 })
    .onConflictDoUpdate({ target: schema.counters.key, set: { value: sql`${schema.counters.value} + 1` } })
    .returning({ value: schema.counters.value });
  return res[0].value;
}

/** Indian financial year label for a date: Apr 2026–Mar 2027 → "26-27". */
export function fyLabel(d: Date) {
  const ist = new Date(d.getTime() + 5.5 * 3600_000);
  const y = ist.getUTCFullYear() % 100;
  const start = ist.getUTCMonth() >= 3 ? y : y - 1;
  return `${String(start).padStart(2, "0")}-${String((start + 1) % 100).padStart(2, "0")}`;
}

export async function audit(userId: number | null, action: string, entity: string, entityId?: string | number, detail?: unknown) {
  const db = await getDb();
  await db.insert(schema.auditLog).values({ userId, action, entity, entityId: entityId == null ? null : String(entityId), detail: detail ?? null });
}
