import Link from "next/link";
import { Suspense } from "react";
import { desc, eq, sql } from "drizzle-orm";
import { requireRole } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { baseUrl } from "@/lib/admin/notify";
import { getSettings } from "@/lib/admin/settings";
import { getWa, saveWa, templateGuide } from "@/lib/admin/whatsapp";
import { fmtDateTime, isoDate, istStart } from "@/lib/admin/util";
import { newVerifyToken, saveWhatsapp, testWhatsapp } from "../../../_actions/whatsapp";
import { PageTitle } from "@/components/admin/PageTitle";
import { AutoSwitch } from "@/components/admin/AutoSwitch";
import { ActionForm } from "@/components/admin/ActionForm";
import { CopyButton } from "@/components/admin/CopyButton";
import { Field } from "@/components/admin/ui";
import { inputCls } from "@/components/admin/styles";

export const metadata = { title: "WhatsApp connection" };

export default function WhatsappPage() {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-white/5" aria-busy="true" />}>
      <Whatsapp />
    </Suspense>
  );
}

const steps = [
  {
    t: "Meta Business account",
    d: "Create or open your business at business.facebook.com and complete Business Verification (GST / Udyam / shop licence, business address, phone).",
  },
  {
    t: "Meta developer app with WhatsApp",
    d: "At developers.facebook.com → My Apps → Create app → type Business → add the WhatsApp product. Link it to the business above.",
  },
  {
    t: "Connect the gym's number",
    d: "WhatsApp → API Setup → Add phone number. To keep using the WhatsApp Business app on the same number, choose the option to connect your existing WhatsApp Business app number (Coexistence) when Meta offers it. Otherwise use a number that is not on WhatsApp yet.",
  },
  {
    t: "Copy two IDs",
    d: "From WhatsApp → API Setup copy the Phone number ID and the WhatsApp Business Account ID into the boxes below.",
  },
  {
    t: "Permanent access token",
    d: "Business settings → Users → System users → Add (Admin) → Assign assets (your app and WhatsApp account, full control) → Generate token with whatsapp_business_messaging and whatsapp_business_management. Paste it below. The temporary 24-hour token from API Setup also works for a quick test.",
  },
  {
    t: "App secret",
    d: "App settings → Basic → App secret → Show. Paste it below. It proves that incoming messages really come from Meta.",
  },
  {
    t: "Webhook",
    d: "WhatsApp → Configuration → Webhook → Edit: paste the Callback URL and Verify token shown on this page, then Verify and save. Under Webhook fields, subscribe to “messages”.",
  },
  {
    t: "Message templates",
    d: "WhatsApp Manager → Message templates: create the templates with the exact text shown under “Template texts” on this page. After Meta approves them, type their names in the boxes. Until then messages go out only to members who messaged the gym in the last 24 hours, and the rest wait for one-tap sending.",
  },
  {
    t: "Payment method",
    d: "WhatsApp Manager → Payment settings: add a card so Meta can charge for template messages (replies within 24 hours are free).",
  },
];

async function Whatsapp() {
  await requireRole("owner");
  let wa = await getWa();
  if (!wa.verifyToken) {
    await saveWa(wa);
    wa = await getWa();
  }
  const db = await getDb();
  const inbox = await db.select().from(schema.waInbound).where(eq(schema.waInbound.direction, "in")).orderBy(desc(schema.waInbound.at)).limit(10);
  const X = schema.messages;
  const today = isoDate();
  const n = (cond: ReturnType<typeof sql>) => sql<number>`count(*) filter (where ${cond})`.mapWith(Number);
  const [[count], { autoSend }] = await Promise.all([
    db
      .select({
        today: n(sql`${X.status} = 'sent' and ${X.sentAt} >= ${istStart(today)}`),
        month: n(sql`${X.status} = 'sent' and ${X.sentAt} >= ${istStart(`${today.slice(0, 7)}-01`)}`),
        total: n(sql`${X.status} = 'sent'`),
        waiting: n(sql`${X.status} = 'pending'`),
        failed: n(sql`${X.status} = 'failed'`),
      })
      .from(X)
      .where(eq(X.channel, "whatsapp")),
    getSettings(),
  ]);
  const site = await baseUrl();
  const callback = `${site}/api/whatsapp/webhook`;
  const local = /localhost|127\.0\.0\.1/.test(site);
  const mask = (v: string) => (v ? `Saved (ends …${v.slice(-4)})` : "Not saved");

  const status = !wa.phoneNumberId || !wa.accessToken ? { t: "Not connected", c: "bg-white/10 text-muted" } : wa.lastTestOk ? { t: autoSend ? "Connected and sending" : "Connected, auto messages are off", c: "bg-emerald-500/15 text-emerald-300" } : wa.lastTestOk === false ? { t: "Connection failed", c: "bg-red-500/15 text-red-300" } : { t: "Saved, not tested yet", c: "bg-amber-400/15 text-amber-300" };

  return (
    <div className="max-w-4xl">
      <PageTitle
        title="WhatsApp connection"
        sub="Connect the gym's WhatsApp Business number to send receipts, reminders and reports automatically."
        actions={
          <Link href="/admin/settings" className="btn btn-secondary">
            Back to settings
          </Link>
        }
      />

      <section className="mb-4 flex flex-col gap-4 rounded-2xl border border-line bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className={`rounded-md px-2 py-1 text-sm font-semibold ${status.c}`}>{status.t}</span>
          {wa.verifiedName && (
            <p className="mt-2 font-semibold">
              {wa.verifiedName} <span className="font-normal text-muted">{wa.displayNumber}</span>
            </p>
          )}
          <p className="mt-1 text-sm text-subtle">
            Last test: {wa.lastTestAt ? fmtDateTime(wa.lastTestAt) : "never"}
            {wa.lastTestError ? ` · ${wa.lastTestError}` : ""} · Last message received: {wa.lastWebhookAt ? fmtDateTime(wa.lastWebhookAt) : "none yet"}
          </p>
        </div>
        <ActionForm action={testWhatsapp} submitLabel="Test connection" pendingLabel="Testing…" resetOnSuccess={false}>
          {null}
        </ActionForm>
      </section>

      <div className="mb-4">
        <AutoSwitch on={autoSend} />
      </div>
      <dl className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {(
          [
            ["Sent today", count.today],
            ["Sent this month", count.month],
            ["Sent in total", count.total],
            ["Waiting", count.waiting],
            ["Failed", count.failed],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="rounded-2xl border border-line bg-card p-4">
            <dt className="text-sm text-muted">{k}</dt>
            <dd className={`mt-1 font-display text-2xl tabular-nums ${k === "Failed" && v ? "text-red-300" : ""}`}>{v}</dd>
          </div>
        ))}
      </dl>
      <p className="-mt-2 mb-4 text-sm text-subtle">
        WhatsApp messages only.{" "}
        <Link href="/admin/messages" className="underline underline-offset-4">
          See every message
        </Link>
      </p>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.1fr]">
        <section className="rounded-2xl border border-line bg-card p-5">
          <h2 className="font-semibold">What you need (one-time setup)</h2>
          <ol className="mt-4 space-y-4">
            {steps.map((s, i) => (
              <li key={s.t} className="grid grid-cols-[1.75rem_1fr] gap-x-2">
                <span className="font-display text-brand tabular-nums">{i + 1}</span>
                <div>
                  <p className="font-medium">{s.t}</p>
                  <p className="mt-0.5 text-sm text-muted">{s.d}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-5 text-xs text-subtle">Meta changes menu names from time to time; the steps stay the same.</p>
        </section>

        <div className="space-y-4">
          <section className="rounded-2xl border border-line bg-card p-5">
            <h2 className="font-semibold">Webhook details for Meta</h2>
            {local && (
              <p className="mt-2 rounded-lg bg-amber-400/10 px-3 py-2 text-sm text-amber-200">
                This is your computer (localhost). Meta can only reach the live website, so set the webhook after deploying to Vercel. The link below will then show your real domain.
              </p>
            )}
            <div className="mt-3 space-y-3 text-sm">
              <div>
                <p className="text-subtle">Callback URL</p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <code className="rounded bg-ink px-2 py-1.5 break-all">{callback}</code>
                  <CopyButton text={callback} label="Copy" />
                </div>
              </div>
              <div>
                <p className="text-subtle">Verify token</p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <code className="rounded bg-ink px-2 py-1.5 break-all">{wa.verifyToken}</code>
                  <CopyButton text={wa.verifyToken} label="Copy" />
                </div>
              </div>
            </div>
            <div className="mt-3">
              <ActionForm action={newVerifyToken} submitLabel="Make a new verify token" resetOnSuccess={false} danger>
                {null}
              </ActionForm>
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-card p-5">
            <h2 className="mb-4 font-semibold">Connection details</h2>
            <ActionForm action={saveWhatsapp} submitLabel="Save" resetOnSuccess={false}>
              <Field label="WhatsApp number" hint="The gym's number, for your reference.">
                <input name="displayNumber" type="tel" maxLength={25} defaultValue={wa.displayNumber} className={inputCls} />
              </Field>
              <Field label="WhatsApp number ID (Phone number ID)">
                <input name="phoneNumberId" defaultValue={wa.phoneNumberId} inputMode="numeric" className={inputCls} />
              </Field>
              <Field label="Business ID (WhatsApp Business Account ID)">
                <input name="wabaId" defaultValue={wa.wabaId} inputMode="numeric" className={inputCls} />
              </Field>
              <Field label="Access token (API key)" hint={`${mask(wa.accessToken)}. Leave empty to keep it.`}>
                <input name="accessToken" type="password" autoComplete="off" className={inputCls} />
              </Field>
              <Field label="App secret" hint={`${mask(wa.appSecret)}. Leave empty to keep it.`}>
                <input name="appSecret" type="password" autoComplete="off" className={inputCls} />
              </Field>
              <Field label="Graph API version" hint="Shown in Meta's API Setup sample (e.g. v23.0).">
                <input name="graphVersion" defaultValue={wa.graphVersion} className={inputCls} />
              </Field>

              <fieldset className="space-y-3 rounded-xl border border-line p-4">
                <legend className="px-1 text-sm font-medium text-muted">Approved template names (optional for now)</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Welcome">
                    <input name="t_welcome" defaultValue={wa.templates.welcome} placeholder="sfc_welcome" className={inputCls} />
                  </Field>
                  <Field label="Payment receipt">
                    <input name="t_receipt" defaultValue={wa.templates.receipt} placeholder="sfc_receipt" className={inputCls} />
                  </Field>
                  <Field label="Renewal reminder">
                    <input name="t_reminder" defaultValue={wa.templates.reminder} placeholder="sfc_renewal" className={inputCls} />
                  </Field>
                  <Field label="Balance reminder">
                    <input name="t_due" defaultValue={wa.templates.due} placeholder="sfc_balance" className={inputCls} />
                  </Field>
                  <Field label="Diet or workout plan">
                    <input name="t_plan" defaultValue={wa.templates.plan} placeholder="sfc_plan" className={inputCls} />
                  </Field>
                  <Field label="Progress report">
                    <input name="t_report" defaultValue={wa.templates.report} placeholder="sfc_report" className={inputCls} />
                  </Field>
                  <Field label="Offers (Marketing)">
                    <input name="t_offer" defaultValue={wa.templates.offer} placeholder="sfc_offer" className={inputCls} />
                  </Field>
                  <Field label="Template language code">
                    <input name="t_language" defaultValue={wa.templates.language} className={inputCls} />
                  </Field>
                </div>
              </fieldset>

              <label className="flex min-h-11 items-center gap-3">
                <input type="checkbox" name="botEnabled" defaultChecked={wa.botEnabled} className="h-5 w-5 accent-[#ffc72c]" />
                Chatbot auto-replies (menu, prices, timings)
              </label>
            </ActionForm>
          </section>

          <section className="rounded-2xl border border-line bg-card p-5">
            <h2 className="font-semibold">Template texts</h2>
            <p className="mt-1 text-sm text-subtle">Copy each one into WhatsApp Manager without changing the numbers in brackets.</p>
            <ul className="mt-3 space-y-4 text-sm">
              {templateGuide.map((t) => (
                <li key={t.key}>
                  <p className="font-medium">
                    {t.label} <span className="font-normal text-subtle">{t.name}, {t.category}</span>
                  </p>
                  <p className="my-2 rounded-lg bg-ink p-3 text-muted">{t.body}</p>
                  <CopyButton text={t.body} label="Copy" />
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl border border-line bg-card p-5">
            <h2 className="font-semibold">Latest messages received</h2>
            {inbox.length === 0 ? (
              <p className="mt-2 text-sm text-subtle">Nothing yet. After the webhook is set, send “Hi” to the gym number to test.</p>
            ) : (
              <ul className="mt-3 divide-y divide-line text-sm">
                {inbox.map((m) => (
                  <li key={m.id} className="py-2">
                    <span className="font-medium">{m.name ?? m.waId}</span> <span className="text-subtle">{fmtDateTime(m.at)}</span>
                    <span className="block text-muted">{m.body ?? `[${m.type}]`}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
