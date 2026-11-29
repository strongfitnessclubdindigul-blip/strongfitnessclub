"use client";

import { useFormStatus } from "react-dom";


export function Field({ label, hint, children, className = "" }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="text-sm font-medium text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-subtle">{hint}</span>}
    </label>
  );
}

export function SubmitButton({ children, className = "btn btn-primary", pendingText = "Saving…" }: { children: React.ReactNode; className?: string; pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={`${className} disabled:opacity-60`}>
      {pending ? pendingText : children}
    </button>
  );
}

export function FormMessage({ state }: { state?: { error?: string; ok?: string; secret?: string } }) {
  if (!state?.error && !state?.ok) return null;
  return (
    <div role={state.error ? "alert" : "status"} className={`rounded-lg px-3 py-2 text-sm ${state.error ? "bg-red-500/10 text-red-300" : "bg-emerald-500/10 text-emerald-300"}`}>
      <p>{state.error ?? state.ok}</p>
      {state.secret && (
        <p className="mt-2 text-paper">
          Temporary password: <code className="rounded bg-ink px-2 py-1 font-mono text-base text-brand select-all">{state.secret}</code>
          <span className="mt-1 block text-xs text-muted">Shown only once. Share it privately; they will set their own password after signing in.</span>
        </p>
      )}
    </div>
  );
}
