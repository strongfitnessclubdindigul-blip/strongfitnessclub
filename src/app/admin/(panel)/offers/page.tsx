import Link from "next/link";
import { Suspense } from "react";
import { desc, sql } from "drizzle-orm";
import { requireRole } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import type { OfferAudience } from "@/lib/db/schema";
import { emailConfigured, whatsappConfigured } from "@/lib/admin/notify";
import { audienceLabel, offerAudience } from "@/lib/admin/offers";
import { addDays, fmtDate, isoDate } from "@/lib/admin/util";
import { cancelOffer, createOffer } from "../../_actions/outreach";
import { ActionForm } from "@/components/admin/ActionForm";
import { OfferSender } from "@/components/admin/OfferSender";
import { PageTitle } from "@/components/admin/PageTitle";
import { Field } from "@/components/admin/ui";
import { inputCls } from "@/components/admin/styles";

export const metadata = { title: "Offers" };

export default function OffersPage() {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-white/5" aria-busy="true" />}>
      <Offers />
    </Suspense>
  );
}

async function Offers() {
  await requireRole("owner");
  const db = await getDb();
  const today = isoDate();
  const groups: OfferAudience[] = ["all", "active", "expiring", "expired"];
  const [offers, stats, wa, ...sizes] = await Promise.all([
    db.select().from(schema.offers).orderBy(desc(schema.offers.id)).limit(50),
    db
      .select({ offerId: schema.messages.offerId, status: schema.messages.status, n: sql<number>`count(*)::int` })
      .from(schema.messages)
      .where(sql`${schema.messages.offerId} is not null`)
      .groupBy(schema.messages.offerId, schema.messages.status),
    whatsappConfigured(),
    ...groups.map((g) => offerAudience(g).then((r) => r.length)),
  ]);
  const email = await emailConfigured();
  const count = (id: number, ...s: string[]) => stats.filter((x) => x.offerId === id && s.includes(x.status)).reduce((t, x) => t + x.n, 0);

  return (
    <>
      <PageTitle title="Offers" sub="Send an offer to members who agreed to get offers. They can stop it any time by replying STOP." />
      {(!wa || !email) && (
        <p className="mb-4 rounded-xl bg-amber-400/10 p-4 text-sm text-amber-200">
          {!wa && "WhatsApp is not connected, so WhatsApp messages wait in Messages for one-tap sending. "}
          {!email && "Email is not connected, so emails wait until Gmail is connected in Settings."}
        </p>
      )}
      <div className="grid gap-4 xl:grid-cols-[1fr_1.2fr]">
        <section className="h-fit rounded-2xl border border-line bg-card p-5">
          <h2 className="mb-4 font-semibold">New offer</h2>
          <ActionForm action={createOffer} submitLabel="Prepare offer" pendingLabel="Preparing…">
            <Field label="Title">
              <input name="title" required maxLength={80} placeholder="e.g. Pongal offer" className={inputCls} />
            </Field>
            <Field label="Offer">
              <textarea name="body" rows={4} required maxLength={700} placeholder="e.g. Join the annual plan this week and get one extra month." className={inputCls} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Offer code (optional)">
                <input name="code" maxLength={20} placeholder="PONGAL27" className={`${inputCls} uppercase`} />
              </Field>
              <Field label="Last date">
                <input name="validTill" type="date" min={today} required defaultValue={addDays(today, 7)} className={inputCls} />
              </Field>
            </div>
            <Field label="Send to">
              <select name="audience" className={inputCls}>
                {groups.map((g, i) => (
                  <option key={g} value={g}>
                    {audienceLabel[g]} ({sizes[i]})
                  </option>
                ))}
              </select>
            </Field>
            <div className="flex flex-wrap gap-x-6">
              <label className="flex min-h-11 items-center gap-3">
                <input type="checkbox" name="viaWhatsapp" defaultChecked className="h-5 w-5 accent-[#ffc72c]" />
                WhatsApp
              </label>
              <label className="flex min-h-11 items-center gap-3">
                <input type="checkbox" name="viaEmail" defaultChecked className="h-5 w-5 accent-[#ffc72c]" />
                Email
              </label>
            </div>
            <p className="text-sm text-subtle">Nothing is sent until you tap “Send now” on the prepared offer. Meta charges for WhatsApp offers.</p>
          </ActionForm>
        </section>

        <section className="min-w-0">
          {offers.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line p-10 text-center text-muted">No offers yet.</p>
          ) : (
            <ul className="space-y-3">
              {offers.map((o) => {
                const waiting = count(o.id, "pending", "failed");
                const skipped = count(o.id, "skipped");
                const over = Boolean(o.validTill && o.validTill < today);
                return (
                  <li key={o.id} className="rounded-2xl border border-line bg-card p-5">
                    <p className="font-semibold">
                      {o.title}
                      {o.code && <span className="ml-2 rounded-md bg-brand-soft px-2 py-0.5 font-mono text-sm text-brand">{o.code}</span>}
                    </p>
                    <p className="mt-1 text-sm break-words whitespace-pre-wrap text-muted">{o.body}</p>
                    <p className="mt-2 text-sm text-subtle">
                      {audienceLabel[o.audience]} · {over ? "ended" : "till"} {fmtDate(o.validTill)} · {count(o.id, "sent")} sent, {waiting} waiting{skipped ? `, ${skipped} cancelled` : ""}
                    </p>
                    {waiting > 0 && (
                      <div className="mt-3 flex flex-wrap items-start gap-2">
                        {!over && <OfferSender offerId={o.id} waiting={waiting} />}
                        <Link href="/admin/messages" className="btn btn-secondary !min-h-10 !px-3 text-sm">
                          Open in Messages
                        </Link>
                        <form action={cancelOffer.bind(null, o.id)}>
                          <button type="submit" className="btn btn-secondary !min-h-10 !px-3 text-sm text-muted">
                            Cancel the rest
                          </button>
                        </form>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
