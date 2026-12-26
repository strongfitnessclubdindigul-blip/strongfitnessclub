"use client";

import { useState, useTransition } from "react";
import { tryChatbot } from "@/app/admin/_actions/outreach";
import { inputCls } from "./styles";

type Line = { me?: string; reply?: string; menu?: string[]; button?: string };

/** Try the saved chatbot here; nothing is sent to WhatsApp. */
export function BotTester() {
  const [lines, setLines] = useState<Line[]>([]);
  const [pending, start] = useTransition();
  const ask = (text: string) => {
    if (!text.trim()) return;
    start(async () => {
      try {
        const r = await tryChatbot(text);
        setLines((l) => [...l.slice(-8), { me: text }, r]);
      } catch {
        setLines((l) => [...l, { reply: "No connection. Try again." }]);
      }
    });
  };
  return (
    <div>
      <ul aria-live="polite" className="max-h-96 space-y-2 overflow-y-auto text-sm">
        {lines.map((l, i) => (
          <li key={i} className={l.me ? "text-right" : ""}>
            <span className={`inline-block max-w-[90%] rounded-2xl px-3 py-2 text-left break-words whitespace-pre-wrap ${l.me ? "bg-brand-soft" : "bg-ink"}`}>
              {l.me ?? l.reply}
              {l.menu && (
                <span className="mt-2 flex flex-wrap gap-1.5 border-t border-line pt-2">
                  {l.menu.map((m) => (
                    <button key={m} type="button" onClick={() => ask(m)} className="min-h-9 rounded-lg border border-line px-2.5 text-brand">
                      {m}
                    </button>
                  ))}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
      <form
        method="post"
        className="mt-3 flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          ask(String(new FormData(e.currentTarget).get("t") ?? ""));
          e.currentTarget.reset();
        }}
      >
        <label className="min-w-0 flex-1">
          <span className="text-sm font-medium text-muted">Type like a customer</span>
          <input name="t" placeholder="Hi" autoComplete="off" className={inputCls} />
        </label>
        <button type="submit" disabled={pending} className="btn btn-secondary disabled:opacity-60">
          Try
        </button>
      </form>
    </div>
  );
}
