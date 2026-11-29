import { Suspense } from "react";
import { desc, eq } from "drizzle-orm";
import { requireRole } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { fmtDateTime } from "@/lib/admin/util";
import { PageTitle } from "@/components/admin/PageTitle";

export const metadata = { title: "Activity log" };

export default function ActivityPage() {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-white/5" aria-busy="true" />}>
      <Activity />
    </Suspense>
  );
}

async function Activity() {
  await requireRole("owner");
  const db = await getDb();
  const [logins, changes] = await Promise.all([
    db.select({ l: schema.loginLogs, name: schema.users.name }).from(schema.loginLogs).leftJoin(schema.users, eq(schema.users.id, schema.loginLogs.userId)).orderBy(desc(schema.loginLogs.at)).limit(100),
    db.select({ a: schema.auditLog, name: schema.users.name }).from(schema.auditLog).leftJoin(schema.users, eq(schema.users.id, schema.auditLog.userId)).orderBy(desc(schema.auditLog.at)).limit(150),
  ]);
  const device = (ua: string | null) => (!ua ? "–" : /iPad|Tablet|Android(?!.*Mobile)/i.test(ua) ? "Tablet" : /Mobile|iPhone|Android/i.test(ua) ? "Phone" : "Computer");

  return (
    <>
      <PageTitle title="Activity log" sub="Who signed in, and who changed what. Kept for your records." />
      <div className="grid gap-4 xl:grid-cols-2">
        <section className="rounded-2xl border border-line bg-card p-5">
          <h2 className="mb-3 font-semibold">Sign-ins</h2>
          <ul className="divide-y divide-line text-sm">
            {logins.map(({ l, name }) => (
              <li key={l.id} className="flex flex-wrap justify-between gap-2 py-2.5">
                <span>
                  <span className="font-medium">{name ?? l.email}</span>{" "}
                  <span className={l.success ? "text-emerald-300" : "text-red-300"}>{l.success ? "signed in" : "failed attempt"}</span>
                </span>
                <span className="text-subtle">
                  {fmtDateTime(l.at)} · {device(l.userAgent)}
                  {l.ip ? ` · ${l.ip}` : ""}
                </span>
              </li>
            ))}
            {logins.length === 0 && <li className="py-2 text-subtle">No sign-ins yet.</li>}
          </ul>
        </section>
        <section className="rounded-2xl border border-line bg-card p-5">
          <h2 className="mb-3 font-semibold">Changes</h2>
          <ul className="divide-y divide-line text-sm">
            {changes.map(({ a, name }) => (
              <li key={a.id} className="py-2.5">
                <span className="font-medium">{name ?? "System"}</span>{" "}
                <span className="text-muted">
                  {a.action.replace(/_/g, " ")} {a.entity}
                  {a.entityId ? ` #${a.entityId}` : ""}
                </span>
                <span className="block text-subtle">{fmtDateTime(a.at)}</span>
              </li>
            ))}
            {changes.length === 0 && <li className="py-2 text-subtle">No changes yet.</li>}
          </ul>
        </section>
      </div>
    </>
  );
}
