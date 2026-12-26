"use client";

import { Fragment, startTransition, useActionState, useState } from "react";
import { FormMessage } from "./ui";

type Result = { error?: string; ok?: string; secret?: string } | undefined;

/**
 * Small admin form bound to a server action. Keeps typed values when the server
 * returns an error, clears them after success.
 */
export function ActionForm({
  action,
  submitLabel,
  pendingLabel = "Saving…",
  children,
  className = "space-y-4",
  danger = false,
  resetOnSuccess = true,
}: {
  action: (s: Result, f: FormData) => Promise<Result>;
  submitLabel: string;
  pendingLabel?: string;
  children: React.ReactNode;
  className?: string;
  danger?: boolean;
  resetOnSuccess?: boolean;
}) {
  const [state, run, pending] = useActionState(action, undefined);
  // A new round gives every field a fresh start, including photos and fields with their own state
  const [seen, setSeen] = useState(state);
  const [round, setRound] = useState(0);
  if (state !== seen) {
    setSeen(state);
    if (state?.ok && resetOnSuccess) setRound(round + 1);
  }

  return (
    <form
      // POST even if submitted before the page finishes loading, so values never end up in the URL
      method="post"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => run(fd));
      }}
      className={className}
    >
      <FormMessage state={state} />
      <Fragment key={round}>{children}</Fragment>
      <button type="submit" disabled={pending} className={`btn ${danger ? "border border-red-400/60 text-red-300 hover:bg-red-500/10" : "btn-primary"} w-full disabled:opacity-60 sm:w-auto`}>
        {pending ? pendingLabel : submitLabel}
      </button>
    </form>
  );
}
