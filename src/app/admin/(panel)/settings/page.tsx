import Link from "next/link";
import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { getEmail, getSettings } from "@/lib/admin/settings";
import { whatsappConfigured } from "@/lib/admin/notify";
import { saveBusinessSettings, saveEmailConnection, testEmail } from "../../_actions/manage";
import { PageTitle } from "@/components/admin/PageTitle";
import { AutoSwitch } from "@/components/admin/AutoSwitch";
import { ActionForm } from "@/components/admin/ActionForm";
import { Field } from "@/components/admin/ui";
import { inputCls } from "@/components/admin/styles";
import { PhotoInput } from "@/components/admin/FormParts";

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-white/5" aria-busy="true" />}>
      <Settings />
    </Suspense>
  );
}

function Group({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-2xl border border-line bg-card p-5">
      <legend className="sr-only">{title}</legend>
      <h2 className="font-semibold">{title}</h2>
      {sub && <p className="mt-1 text-sm text-subtle">{sub}</p>}
      <div className="mt-4">{children}</div>
    </fieldset>
  );
}

function Toggle({ name, label, checked }: { name: string; label: string; checked: boolean }) {
  return (
    <label className="flex min-h-11 items-center gap-3">
      <input type="checkbox" name={name} defaultChecked={checked} className="h-5 w-5 accent-[#ffc72c]" />
      {label}
    </label>
  );
}

async function Settings() {
  await requireRole("owner");
  const s = await getSettings();
  const mail = await getEmail();
  const email = Boolean(mail.appPassword);
  const fromEnv = Boolean(process.env.GMAIL_APP_PASSWORD);
  const wa = await whatsappConfigured();

  return (
    <div className="max-w-3xl">
      <PageTitle title="Settings" sub="Business details used on receipts, GST, payment details and automatic messages." />
      <div className="mb-4 space-y-4">
        <AutoSwitch on={s.autoSend} />
        <section className="rounded-2xl border border-line bg-card p-5">
          <h2 className="font-semibold">Email connection (Gmail)</h2>
          <p className="mt-1 mb-4 text-sm text-subtle">Every email goes out from this Gmail, and enquiries from the website arrive in it.</p>
          {fromEnv ? (
            <p className="text-sm text-muted">{mail.address}: the app password is set on the server (Vercel) and is used from there.</p>
          ) : (
            <>
              <ol className="mb-4 list-decimal space-y-1 pl-5 text-sm text-muted">
                <li>Sign in to this Gmail and open myaccount.google.com/security. Turn on 2-Step Verification.</li>
                <li>Open myaccount.google.com/apppasswords, type a name such as “Gym website” and tap Create.</li>
                <li>Paste the 16-letter password here. It is not the normal Gmail password.</li>
              </ol>
              <ActionForm action={saveEmailConnection} submitLabel="Save email connection" resetOnSuccess={false}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Gmail address">
                    <input name="address" type="email" required defaultValue={mail.address} className={inputCls} />
                  </Field>
                  <Field label="App password" hint={mail.appPassword ? "Saved. Leave empty to keep it." : "Not saved yet"}>
                    <input name="appPassword" type="password" autoComplete="off" className={inputCls} />
                  </Field>
                </div>
              </ActionForm>
            </>
          )}
          {email && (
            <div className="mt-3">
              <ActionForm action={testEmail} submitLabel="Send me a test email" pendingLabel="Sending…" resetOnSuccess={false}>
                {null}
              </ActionForm>
            </div>
          )}
        </section>
      </div>
      <ActionForm action={saveBusinessSettings} submitLabel="Save settings" resetOnSuccess={false} className="space-y-4">
        <Group title="Business details" sub="Printed at the top of every receipt and invoice.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Business / legal name" className="sm:col-span-2">
              <input name="legalName" defaultValue={s.legalName} className={inputCls} />
            </Field>
            <Field label="Address" className="sm:col-span-2">
              <textarea name="address" rows={2} defaultValue={s.address} className={`${inputCls} resize-none`} />
            </Field>
            <Field label="Phone">
              <input name="phone" defaultValue={s.phone} className={inputCls} />
            </Field>
            <Field label="Email">
              <input name="email" type="email" defaultValue={s.email} className={inputCls} />
            </Field>
          </div>
        </Group>

        <Group title="GST" sub="Decides which document is issued for every payment.">
          <div className="space-y-2">
            {[
              { v: "none", l: "Not registered", d: "Issues a Payment Receipt. No tax shown." },
              { v: "regular", l: "Regular GST", d: "Issues a Tax Invoice with 18% GST (CGST 9% + SGST 9%)." },
              { v: "composition", l: "Composition scheme", d: "Issues a Bill of Supply. No tax collected." },
            ].map((o) => (
              <label key={o.v} className="flex min-h-12 items-start gap-3 rounded-xl border border-line p-3 has-[:checked]:border-brand">
                <input type="radio" name="gstMode" value={o.v} defaultChecked={s.gstMode === o.v} className="mt-1 h-5 w-5 accent-[#ffc72c]" />
                <span>
                  <span className="font-medium">{o.l}</span>
                  <span className="block text-sm text-subtle">{o.d}</span>
                </span>
              </label>
            ))}
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <Field label="GSTIN">
              <input name="gstin" defaultValue={s.gstin} placeholder="33XXXXX0000X1ZX" className={`${inputCls} uppercase`} />
            </Field>
            <Field label="SAC code">
              <input name="sacCode" defaultValue={s.sacCode} className={inputCls} />
            </Field>
            <Field label="Document prefix">
              <input name="invoicePrefix" defaultValue={s.invoicePrefix} className={inputCls} />
            </Field>
          </div>
          <div className="mt-2">
            <Toggle name="pricesIncludeGst" label="Plan prices already include GST (Regular GST only)" checked={s.pricesIncludeGst} />
          </div>
        </Group>

        <Group title="Payment details" sub="Shown to members in renewal reminders so they can pay by UPI or bank transfer.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="UPI ID">
              <input name="upiId" defaultValue={s.upiId} placeholder="name@bank" className={inputCls} />
            </Field>
            <Field label="UPI name">
              <input name="upiName" defaultValue={s.upiName} className={inputCls} />
            </Field>
            <Field label="Bank name">
              <input name="bankName" defaultValue={s.bankName} className={inputCls} />
            </Field>
            <Field label="Account number">
              <input name="bankAccount" defaultValue={s.bankAccount} inputMode="numeric" className={inputCls} />
            </Field>
            <Field label="IFSC">
              <input name="bankIfsc" defaultValue={s.bankIfsc} className={`${inputCls} uppercase`} />
            </Field>
            <Field label="Branch">
              <input name="bankBranch" defaultValue={s.bankBranch} className={inputCls} />
            </Field>
          </div>
          <div className="mt-4">
            <span className="text-sm font-medium text-muted">Payment QR code image</span>
            <div className="mt-2">
              <PhotoInput name="paymentQr" initial={s.paymentQr || null} camera={false} />
            </div>
            {s.paymentQr && (
              <div className="mt-2">
                <Toggle name="removeQr" label="Remove the saved QR image" checked={false} />
              </div>
            )}
          </div>
        </Group>

        <Group title="Automatic messages" sub="Which messages the switch above covers. Every message is also saved on the Messages page.">
          <p className={`mb-3 rounded-lg px-3 py-2 text-sm ${email ? "bg-emerald-500/10 text-emerald-300" : "bg-amber-400/10 text-amber-300"}`}>
            Email: {email ? "connected (Gmail)" : "not connected yet. Add the Gmail app password above."}
          </p>
          <p className={`mb-4 rounded-lg px-3 py-2 text-sm ${wa ? "bg-emerald-500/10 text-emerald-300" : "bg-amber-400/10 text-amber-300"}`}>
            WhatsApp: {wa ? "connected" : "not connected yet. Staff send each message with one tap from the Messages page."}{" "}
            <Link href="/admin/settings/whatsapp" className="font-semibold underline underline-offset-4">
              {wa ? "Manage" : "Connect WhatsApp"}
            </Link>
          </p>
          <div className="grid gap-x-6 sm:grid-cols-2">
            <Toggle name="n_welcomeEmail" label="Welcome email (new member)" checked={s.notify.welcomeEmail} />
            <Toggle name="n_welcomeWhatsapp" label="Welcome WhatsApp (new member)" checked={s.notify.welcomeWhatsapp} />
            <Toggle name="n_receiptEmail" label="Receipt by email" checked={s.notify.receiptEmail} />
            <Toggle name="n_receiptWhatsapp" label="Receipt on WhatsApp" checked={s.notify.receiptWhatsapp} />
            <Toggle name="n_measurementWhatsapp" label="Body check report on WhatsApp" checked={s.notify.measurementWhatsapp} />
            <Toggle name="n_reminders" label="Renewal reminders" checked={s.notify.reminders} />
            <Toggle name="n_dues" label="Balance reminders (part payments)" checked={s.notify.dues} />
          </div>
          <div className="mt-4">
            <Field label="Remind members this many days before expiry" hint="Comma separated. 0 = on the day, negative = after it ends. Example: 7, 3, 1, 0, -3">
              <input name="reminderDays" defaultValue={s.reminderDays.join(", ")} className={inputCls} />
            </Field>
          </div>
        </Group>
      </ActionForm>
    </div>
  );
}
