import Link from "next/link";
import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { botKinds, getBot } from "@/lib/admin/bot";
import { getWa, waConnected } from "@/lib/admin/whatsapp";
import { resetChatbot, saveChatbot } from "../../../_actions/outreach";
import { ActionForm } from "@/components/admin/ActionForm";
import { BotTester } from "@/components/admin/BotTester";
import { PageTitle } from "@/components/admin/PageTitle";
import { Field } from "@/components/admin/ui";
import { inputCls } from "@/components/admin/styles";

export const metadata = { title: "WhatsApp chatbot" };

export default function ChatbotPage({ searchParams }: PageProps<"/admin/settings/chatbot">) {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-white/5" aria-busy="true" />}>
      <Chatbot searchParams={searchParams} />
    </Suspense>
  );
}

async function Chatbot({ searchParams }: { searchParams: PageProps<"/admin/settings/chatbot">["searchParams"] }) {
  await requireRole("owner");
  const [bot, wa] = await Promise.all([getBot(), getWa()]);
  const live = waConnected(wa) && wa.botEnabled;
  // Set after "Bring back the original menu", so the form starts again with the original texts
  const reset = (await searchParams).reset;
  return (
    <>
      <PageTitle title="WhatsApp chatbot" sub="What people see when they message the gym number. Prices always come from Plans & prices." />
      {reset && (
        <p role="status" className="mb-4 rounded-xl bg-emerald-500/10 p-3 text-sm text-emerald-300">
          The original menu is back.
        </p>
      )}
      <p className={`mb-4 rounded-xl p-4 text-sm ${live ? "bg-emerald-500/10 text-emerald-300" : "bg-amber-400/10 text-amber-200"}`}>
        {live ? "The chatbot is on. " : waConnected(wa) ? "The chatbot is switched off. " : "The chatbot starts after WhatsApp is connected. "}
        <Link href="/admin/settings/whatsapp" className="font-semibold underline underline-offset-4">
          WhatsApp connection
        </Link>
      </p>
      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <ActionForm key={String(reset ?? "")} action={saveChatbot} submitLabel="Save chatbot" resetOnSuccess={false}>
          <section className="space-y-4 rounded-2xl border border-line bg-card p-5">
            <h2 className="font-semibold">Greeting</h2>
            <Field label="First message" hint="{name} becomes the person's first name.">
              <textarea name="greeting" rows={4} required maxLength={900} defaultValue={bot.greeting} className={inputCls} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Menu button text">
                <input name="button" required maxLength={20} defaultValue={bot.button} className={inputCls} />
              </Field>
              <Field label="Stay quiet for (hours)" hint="After you reply, or after the menu was shown. “Hi” or “menu” always brings the menu back.">
                <input name="quietHours" type="number" min={1} max={72} required defaultValue={bot.quietHours} className={inputCls} />
              </Field>
            </div>
          </section>
          <section className="rounded-2xl border border-line bg-card p-5">
            <h2 className="font-semibold">Menu</h2>
            <p className="mt-1 text-sm text-subtle">Up to 10 items (WhatsApp&apos;s limit). Clear a title to remove that item.</p>
            <ol className="mt-4 space-y-3">
              {Array.from({ length: 10 }, (_, i) => {
                const it = bot.items[i];
                return (
                  <li key={i}>
                    <details className="rounded-xl border border-line">
                      <summary className={`flex min-h-12 cursor-pointer items-center px-4 ${it ? "font-medium" : "text-subtle"}`}>
                        {i + 1}. {it?.title ?? "Add an item"}
                      </summary>
                      <div className="space-y-3 border-t border-line p-4">
                        <input type="hidden" name={`id_${i}`} value={it?.id ?? ""} />
                        <div className="grid gap-3 sm:grid-cols-2">
                          <Field label="Title (24 characters)">
                            <input name={`title_${i}`} maxLength={24} defaultValue={it?.title ?? ""} className={inputCls} />
                          </Field>
                          <Field label="What it does">
                            <select name={`kind_${i}`} defaultValue={it?.kind ?? "text"} className={inputCls}>
                              {Object.entries(botKinds).map(([v, l]) => (
                                <option key={v} value={v}>
                                  {l}
                                </option>
                              ))}
                            </select>
                          </Field>
                        </div>
                        <Field label="Reply text">
                          <textarea name={`text_${i}`} rows={4} maxLength={3000} defaultValue={it?.text ?? ""} className={inputCls} />
                        </Field>
                      </div>
                    </details>
                  </li>
                );
              })}
            </ol>
          </section>
        </ActionForm>
        <div className="space-y-4">
          <section className="rounded-2xl border border-line bg-card p-5">
            <h2 className="mb-3 font-semibold">Try it</h2>
            <BotTester />
            <p className="mt-3 text-xs text-subtle">Uses the saved version. Nothing is sent.</p>
          </section>
          <section className="rounded-2xl border border-line bg-card p-5">
            <h2 className="mb-3 font-semibold">Start again</h2>
            <ActionForm action={resetChatbot} submitLabel="Bring back the original menu" resetOnSuccess={false} danger>
              <p className="text-sm text-subtle">Your changes to the greeting and menu will be lost.</p>
            </ActionForm>
          </section>
        </div>
      </div>
    </>
  );
}
