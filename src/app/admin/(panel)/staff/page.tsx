import { Suspense } from "react";
import { asc } from "drizzle-orm";
import { requireRole } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { fmtDateTime, isoDate, istStart } from "@/lib/admin/util";
import { createStaff, resetStaffPassword, updateStaff } from "../../_actions/manage";
import { PageTitle } from "@/components/admin/PageTitle";
import { ActionForm } from "@/components/admin/ActionForm";
import { Field } from "@/components/admin/ui";
import { inputCls } from "@/components/admin/styles";

export const metadata = { title: "Staff & trainers" };

const roleName = { owner: "Owner", staff: "Staff", trainer: "Trainer" } as const;

export default function StaffPage() {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-white/5" aria-busy="true" />}>
      <Staff />
    </Suspense>
  );
}

function RoleSelect({ value }: { value?: string }) {
  return (
    <select name="role" defaultValue={value ?? "staff"} className={inputCls}>
      <option value="staff">Staff: members, payments, messages</option>
      <option value="trainer">Trainer: members and body checks</option>
      <option value="owner">Owner: everything</option>
    </select>
  );
}

async function Staff() {
  const me = await requireRole("owner");
  const db = await getDb();
  const people = await db.select().from(schema.users).orderBy(asc(schema.users.role), asc(schema.users.name));
  const todayStart = istStart(isoDate());

  return (
    <>
      <PageTitle title="Staff & trainers" sub="Create a login for each person. They sign in at /admin with their email." />

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <ul className="space-y-3">
          {people.map((u) => {
            const today = u.lastLoginAt && u.lastLoginAt >= todayStart;
            return (
              <li key={u.id}>
                <details className="group rounded-2xl border border-line bg-card">
                  <summary className="flex min-h-16 cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-5 py-3 [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0">
                      <span className="font-semibold">{u.name}</span>
                      {u.id === me.id && <span className="ml-2 text-xs text-subtle">(you)</span>}
                      <span className="block text-sm text-subtle">
                        {roleName[u.role]} · {u.email}
                        {u.phone ? ` · ${u.phone}` : ""}
                      </span>
                    </span>
                    <span className="flex items-center gap-2 text-sm">
                      {!u.active ? (
                        <span className="rounded-md bg-red-500/15 px-2 py-0.5 text-red-300">Disabled</span>
                      ) : today ? (
                        <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-emerald-300">Signed in today</span>
                      ) : (
                        <span className="rounded-md bg-white/10 px-2 py-0.5 text-muted">Last: {u.lastLoginAt ? fmtDateTime(u.lastLoginAt) : "never"}</span>
                      )}
                      <span aria-hidden className="text-brand transition-transform group-open:rotate-45">
                        +
                      </span>
                    </span>
                  </summary>
                  <div className="space-y-6 border-t border-line p-5">
                    <ActionForm action={updateStaff.bind(null, u.id)} submitLabel="Save" resetOnSuccess={false}>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Name">
                          <input name="name" defaultValue={u.name} className={inputCls} />
                        </Field>
                        <Field label="Mobile">
                          <input name="phone" type="tel" defaultValue={u.phone ?? ""} className={inputCls} />
                        </Field>
                        <Field label="Role" className="sm:col-span-2">
                          <RoleSelect value={u.role} />
                        </Field>
                      </div>
                      <label className="flex min-h-11 items-center gap-3">
                        <input type="checkbox" name="active" defaultChecked={u.active} className="h-5 w-5 accent-[#ffc72c]" />
                        Account active (untick to block sign-in immediately)
                      </label>
                    </ActionForm>
                    {u.id !== me.id && (
                      <div className="border-t border-line pt-5">
                        <p className="mb-3 text-sm text-muted">Forgot their password? Create a new temporary one.</p>
                        <ActionForm action={resetStaffPassword.bind(null, u.id)} submitLabel="Reset password" pendingLabel="Resetting…" danger>
                          {null}
                        </ActionForm>
                      </div>
                    )}
                  </div>
                </details>
              </li>
            );
          })}
        </ul>

        <section className="h-fit rounded-2xl border border-line bg-card p-5">
          <h2 className="mb-4 font-semibold">Add a person</h2>
          <ActionForm action={createStaff} submitLabel="Create login">
            <Field label="Full name">
              <input name="name" required className={inputCls} />
            </Field>
            <Field label="Email (used to sign in)">
              <input name="email" type="email" required className={inputCls} />
            </Field>
            <Field label="Mobile">
              <input name="phone" type="tel" inputMode="tel" className={inputCls} />
            </Field>
            <Field label="Role">
              <RoleSelect />
            </Field>
            <p className="text-xs text-subtle">A temporary password is shown once after saving. They must change it at first sign-in.</p>
          </ActionForm>
        </section>
      </div>
    </>
  );
}
