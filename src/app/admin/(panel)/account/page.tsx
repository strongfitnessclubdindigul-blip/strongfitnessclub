import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { changePassword } from "../../_actions/auth";
import { PageTitle } from "@/components/admin/PageTitle";
import { ActionForm } from "@/components/admin/ActionForm";
import { Field } from "@/components/admin/ui";
import { inputCls } from "@/components/admin/styles";

export const metadata = { title: "My account" };

export default function AccountPage({ searchParams }: PageProps<"/admin/account">) {
  return (
    <Suspense fallback={<div className="h-64 rounded-2xl bg-white/5" aria-busy="true" />}>
      <Account searchParams={searchParams} />
    </Suspense>
  );
}

async function Account({ searchParams }: { searchParams: PageProps<"/admin/account">["searchParams"] }) {
  const me = await requireUser();
  const sp = await searchParams;
  return (
    <div className="max-w-lg">
      <PageTitle title="My account" sub={`${me.name} · ${me.email}`} />
      {(sp.first || me.mustChangePassword) && (
        <p role="status" className="mb-4 rounded-xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-200">
          You signed in with a temporary password. Please set your own password now.
        </p>
      )}
      <section className="rounded-2xl border border-line bg-card p-5">
        <h2 className="mb-4 font-semibold">Change password</h2>
        <ActionForm action={changePassword} submitLabel="Change password">
          <Field label="Current password">
            <input name="current" type="password" autoComplete="current-password" required className={inputCls} />
          </Field>
          <Field label="New password" hint="At least 8 characters, with letters and numbers.">
            <input name="next" type="password" autoComplete="new-password" required minLength={8} className={inputCls} />
          </Field>
          <Field label="Repeat new password">
            <input name="confirm" type="password" autoComplete="new-password" required minLength={8} className={inputCls} />
          </Field>
        </ActionForm>
      </section>
    </div>
  );
}
