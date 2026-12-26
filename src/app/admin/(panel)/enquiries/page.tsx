import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { desc, sql } from "drizzle-orm";
import { can, requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import type { EnquiryStatus } from "@/lib/db/schema";
import { waLink } from "@/lib/admin/notify";
import { addDays, fmtDate, isoDate, waNumber } from "@/lib/admin/util";
import { addEnquiry, updateEnquiry } from "../../_actions/outreach";
import { ActionForm } from "@/components/admin/ActionForm";
import { PageTitle } from "@/components/admin/PageTitle";
import { Field } from "@/components/admin/ui";
import { inputCls } from "@/components/admin/styles";

export const metadata = { title: "Enquiries" };

const label: Record<EnquiryStatus, string> = { new: "New", contacted: "Contacted", visited: "Visited the gym", joined: "Joined", closed: "Not interested" };
const cls: Record<EnquiryStatus, string> = { new: "bg-brand text-ink", contacted: "bg-amber-400/15 text-amber-300", visited: "bg-sky-400/15 text-sky-300", joined: "bg-emerald-500/15 text-emerald-300", closed: "bg-white/10 text-muted" };

export default function EnquiriesPage({ searchParams }: PageProps<"/admin/enquiries">) {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-white/5" aria-busy="true" />}>
      <Enquiries searchParams={searchParams} />
    </Suspense>
  );
}

async function Enquiries({ searchParams }: { searchParams: PageProps<"/admin/enquiries">["searchParams"] }) {
  const me = await requireUser();
  if (!can.runFrontDesk(me.role)) redirect("/admin?denied=1");
  const sp = await searchParams;
  const show = sp.show === "joined" || sp.show === "closed" ? sp.show : "open";
  const db = await getDb();
  const e = schema.enquiries;
  const [rows, counts] = await Promise.all([
    db
      .select()
      .from(e)
      .where(show === "open" ? sql`${e.status} in ('new', 'contacted', 'visited')` : sql`${e.status} = ${show}`)
      .orderBy(desc(e.wantsCall), show === "open" ? sql`${e.followUpOn} asc nulls first` : desc(e.updatedAt), desc(e.createdAt))
      .limit(300),
    db.select({ status: e.status, n: sql<number>`count(*)::int` }).from(e).groupBy(e.status),
  ]);
  const n = (s: EnquiryStatus) => counts.find((c) => c.status === s)?.n ?? 0;
  const total = counts.reduce((s, c) => s + c.n, 0);
  const today = isoDate();

  return (
    <>
      <PageTitle title="Enquiries" sub={total ? `${n("new")} new, ${n("contacted") + n("visited")} in follow-up, ${n("joined")} of ${total} joined.` : "People who asked about the gym. WhatsApp enquiries are added here automatically."} />
      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <div className="min-w-0">
          <nav aria-label="Filter enquiries" className="mb-4 flex flex-wrap gap-2">
            {(["open", "joined", "closed"] as const).map((s) => (
              <Link key={s} href={s === "open" ? "/admin/enquiries" : `/admin/enquiries?show=${s}`} aria-current={s === show ? "true" : undefined} className="inline-flex min-h-10 items-center rounded-lg border border-line px-3 text-sm text-muted hover:text-paper aria-[current=true]:border-brand aria-[current=true]:text-brand">
                {s === "open" ? "Open" : label[s]}
              </Link>
            ))}
          </nav>
          {rows.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line p-10 text-center text-muted">No enquiries here.</p>
          ) : (
            <ul className="space-y-3">
              {rows.map((r) => {
                const due = show === "open" && (!r.followUpOn || r.followUpOn <= today);
                const wa = waLink(r.phone, `Hi${r.name ? ` ${r.name}` : ""}, thank you for your interest in Strong Fitness Club, Dindigul.`);
                const num = waNumber(r.phone);
                return (
                  <li key={r.id} className={`rounded-2xl border bg-card p-4 ${due ? "border-brand/50" : "border-line"}`}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">{r.name ?? "No name"}</span>
                          <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${cls[r.status]}`}>{label[r.status]}</span>
                          {r.wantsCall && <span className="rounded-md bg-red-500/15 px-2 py-0.5 text-xs font-semibold text-red-300">Asked for a call</span>}
                        </p>
                        <p className="text-sm text-muted">
                          {r.phone} · <span className="capitalize">{r.source}</span> · {fmtDate(r.createdAt)}
                          {r.interest ? ` · ${r.interest}` : ""}
                        </p>
                        {r.followUpOn && show === "open" && <p className={`text-sm ${due ? "text-brand" : "text-subtle"}`}>Follow up {r.followUpOn === today ? "today" : `on ${fmtDate(r.followUpOn)}`}</p>}
                        {r.notes && <p className="mt-1 text-sm break-words whitespace-pre-wrap">{r.notes}</p>}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {num && (
                          <a href={`tel:+${num}`} className="btn btn-secondary !min-h-10 !px-3 text-sm">
                            Call
                          </a>
                        )}
                        {wa && (
                          <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-secondary !min-h-10 !px-3 text-sm">
                            WhatsApp
                          </a>
                        )}
                        {r.memberId ? (
                          <Link href={`/admin/members/${r.memberId}`} className="btn btn-secondary !min-h-10 !px-3 text-sm">
                            Member page
                          </Link>
                        ) : (
                          show !== "closed" && (
                            <Link href={`/admin/members/new?enquiry=${r.id}`} className="btn btn-primary !min-h-10 !px-3 text-sm">
                              Make member
                            </Link>
                          )
                        )}
                      </div>
                    </div>
                    <details className="mt-2">
                      <summary className="cursor-pointer text-sm text-subtle hover:text-paper">Update</summary>
                      <div className="mt-3">
                        <ActionForm action={updateEnquiry.bind(null, r.id)} submitLabel="Save" resetOnSuccess={false}>
                          <div className="grid gap-3 sm:grid-cols-3">
                            <Field label="Name">
                              <input name="name" defaultValue={r.name ?? ""} className={inputCls} />
                            </Field>
                            <Field label="Status">
                              <select name="status" defaultValue={r.status} className={inputCls}>
                                {Object.entries(label).map(([v, l]) => (
                                  <option key={v} value={v}>
                                    {l}
                                  </option>
                                ))}
                              </select>
                            </Field>
                            <Field label="Next follow-up">
                              <input name="followUpOn" type="date" defaultValue={r.followUpOn ?? ""} className={inputCls} />
                            </Field>
                          </div>
                          <Field label="Notes">
                            <textarea name="notes" rows={2} defaultValue={r.notes ?? ""} className={inputCls} />
                          </Field>
                        </ActionForm>
                      </div>
                    </details>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <section className="h-fit rounded-2xl border border-line bg-card p-5">
          <h2 className="mb-4 font-semibold">Add an enquiry</h2>
          <ActionForm action={addEnquiry} submitLabel="Add enquiry">
            <Field label="Name">
              <input name="name" required autoComplete="off" className={inputCls} />
            </Field>
            <Field label="Mobile number">
              <input name="phone" type="tel" inputMode="tel" required autoComplete="off" className={inputCls} />
            </Field>
            <Field label="How did they contact you?">
              <select name="source" className={inputCls}>
                <option value="walk-in">Walk-in</option>
                <option value="phone">Phone call</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="instagram">Instagram</option>
                <option value="website">Website</option>
                <option value="other">Other</option>
              </select>
            </Field>
            <Field label="Interested in">
              <input name="interest" placeholder="e.g. Weight loss, annual plan" className={inputCls} />
            </Field>
            <Field label="Next follow-up">
              <input name="followUpOn" type="date" min={today} defaultValue={addDays(today, 2)} className={inputCls} />
            </Field>
            <Field label="Notes">
              <textarea name="notes" rows={2} className={inputCls} />
            </Field>
          </ActionForm>
        </section>
      </div>
    </>
  );
}
