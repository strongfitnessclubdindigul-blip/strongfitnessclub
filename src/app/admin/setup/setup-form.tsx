"use client";

import { useActionState } from "react";
import { setupOwner } from "../_actions/auth";
import { Field, FormMessage, SubmitButton } from "@/components/admin/ui";
import { inputCls } from "@/components/admin/styles";

export function SetupForm() {
  const [state, action] = useActionState(setupOwner, undefined);
  return (
    <form action={action} className="space-y-4">
      <FormMessage state={state} />
      <Field label="Your name">
        <input name="name" autoComplete="name" required className={inputCls} />
      </Field>
      <Field label="Email (used to sign in)">
        <input name="email" type="email" autoComplete="username" required className={inputCls} />
      </Field>
      <Field label="Mobile">
        <input name="phone" type="tel" inputMode="tel" autoComplete="tel" className={inputCls} />
      </Field>
      <Field label="Password" hint="At least 8 characters, with letters and numbers.">
        <input name="password" type="password" autoComplete="new-password" required minLength={8} className={inputCls} />
      </Field>
      <SubmitButton className="btn btn-primary w-full" pendingText="Creating…">
        Create owner account
      </SubmitButton>
    </form>
  );
}
