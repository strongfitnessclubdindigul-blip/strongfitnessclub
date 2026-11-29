"use client";

import { useActionState } from "react";
import { login } from "../_actions/auth";
import { Field, FormMessage, SubmitButton } from "@/components/admin/ui";
import { inputCls } from "@/components/admin/styles";

export function LoginForm() {
  const [state, action] = useActionState(login, undefined);
  return (
    <form action={action} className="space-y-4">
      <FormMessage state={state} />
      <Field label="Email">
        <input name="email" type="email" autoComplete="username" required className={inputCls} />
      </Field>
      <Field label="Password">
        <input name="password" type="password" autoComplete="current-password" required className={inputCls} />
      </Field>
      <SubmitButton className="btn btn-primary w-full" pendingText="Signing in…">
        Sign in
      </SubmitButton>
      <p className="text-center text-sm text-subtle">Forgot your password? Ask the owner to reset it.</p>
    </form>
  );
}
