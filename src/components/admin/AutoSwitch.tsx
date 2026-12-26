"use client";

import { useOptimistic, useTransition } from "react";
import { setAutoSend } from "@/app/admin/_actions/manage";

/** The one on/off switch for messages the app sends by itself. */
export function AutoSwitch({ on }: { on: boolean }) {
  const [shown, setShown] = useOptimistic(on);
  const [pending, start] = useTransition();
  return (
    <div className={`flex items-center justify-between gap-4 rounded-2xl border p-5 ${shown ? "border-emerald-500/40 bg-emerald-500/10" : "border-line bg-card"}`}>
      <div>
        <p id="auto-label" className="font-semibold">
          Auto messages are {shown ? "on" : "off"}
        </p>
        <p className="mt-1 text-sm text-muted">
          {shown ? "Welcome, receipt and reminder messages go out by themselves on email and WhatsApp." : "Nothing is sent by itself. Messages wait in “Messages to send” until someone sends them."}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={shown}
        aria-labelledby="auto-label"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setShown(!shown);
            await setAutoSend(!shown);
          })
        }
        className="group relative h-9 w-16 shrink-0 rounded-full bg-white/20 transition-colors aria-checked:bg-emerald-500"
      >
        <span className="absolute top-1 left-1 h-7 w-7 rounded-full bg-white transition-transform group-aria-checked:translate-x-7" />
      </button>
    </div>
  );
}
