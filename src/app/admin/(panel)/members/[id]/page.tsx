import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { and, asc, desc, eq, gte } from "drizzle-orm";
import { can, requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { baseUrl, waLink } from "@/lib/admin/notify";
import { docTitle } from "@/lib/admin/billing";
import { addDays, ageOn, fmtDate, fmtDateTime, fmtTime, isoDate, payModeLabel, rupees, statusClass, statusFor, statusLabel } from "@/lib/admin/util";
import { addMeasurement, recordPayment, renewMembership, saveDietPlan, voidPayment } from "../../../_actions/members";
import { PageTitle } from "@/components/admin/PageTitle";
import { ActionForm } from "@/components/admin/ActionForm";
import { MeasurementFields, PlanPaymentFields } from "@/components/admin/FormParts";
import { Field } from "@/components/admin/ui";
import { inputCls } from "@/components/admin/styles";
import { CopyButton } from "@/components/admin/CopyButton";
import { PtPanel } from "@/components/admin/PtPanel";

export const metadata = { title: "Member" };

export default function MemberPage({ params, searchParams }: PageProps<"/admin/members/[id]">) {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-white/5" aria-busy="true" />}>
      <Member params={params} searchParams={searchParams} />
    </Suspense>
  );
}

function Box({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-card p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Disclosure({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="group rounded-2xl border border-line bg-card">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between px-5 font-semibold [&::-webkit-details-marker]:hidden">
        {title}
        <span aria-hidden className="text-xl text-brand transition-transform group-open:rotate-45">
          +
        </span>
      </summary>
      <div className="border-t border-line p-5">{children}</div>
    </details>
  );
}

async function Member({ params, searchParams }: { params: PageProps<"/admin/members/[id]">["params"]; searchParams: PageProps<"/admin/members/[id]">["searchParams"] }) {
  const me = await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  const memberId = Number(id);
  if (!Number.isInteger(memberId)) notFound();
  const db = await getDb();
  const m = (await db.select().from(schema.members).where(eq(schema.members.id, memberId)).limit(1))[0];
  if (!m) notFound();

  const [plans, mships, pays, meas, msgs, trainerRows, visits, diets] = await Promise.all([
    db.select().from(schema.plans).where(eq(schema.plans.active, true)).orderBy(asc(schema.plans.sort)),
    db.select().from(schema.memberships).where(eq(schema.memberships.memberId, memberId)).orderBy(desc(schema.memberships.endDate)),
    db.select().from(schema.payments).where(eq(schema.payments.memberId, memberId)).orderBy(desc(schema.payments.paidAt)),
    db.select().from(schema.measurements).where(eq(schema.measurements.memberId, memberId)).orderBy(desc(schema.measurements.takenOn), desc(schema.measurements.id)),
    db.select().from(schema.messages).where(eq(schema.messages.memberId, memberId)).orderBy(desc(schema.messages.createdAt)).limit(20),
    db.select({ id: schema.users.id, name: schema.users.name, active: schema.users.active }).from(schema.users).where(eq(schema.users.role, "trainer")).orderBy(asc(schema.users.name)),
    db.select().from(schema.attendance).where(and(eq(schema.attendance.memberId, memberId), gte(schema.attendance.day, addDays(isoDate(), -29)))).orderBy(desc(schema.attendance.day)),
    db.select({ d: schema.dietPlans, by: schema.users.name }).from(schema.dietPlans).leftJoin(schema.users, eq(schema.users.id, schema.dietPlans.byUser)).where(eq(schema.dietPlans.memberId, memberId)).orderBy(desc(schema.dietPlans.id)).limit(5),
  ]);
  const allTrainers = new Map(trainerRows.map((t) => [t.id, t.name]));
  const activeTrainers = trainerRows.filter((t) => t.active).map((t) => ({ id: t.id, name: t.name }));

  const today = isoDate();
  const latestGym = mships.find((x) => x.kind === "membership");
  const status = statusFor(latestGym?.endDate, today);
  const pt = mships.find((x) => x.kind === "pt" && !x.stoppedAt && x.startDate <= today && x.endDate >= today);
  const billed = mships.reduce((s, x) => s + x.price, 0);
  const paid = pays.filter((p) => !p.voided).reduce((s, p) => s + p.amount, 0);
  const balance = Math.max(0, billed - paid);
  const cardUrl = `${await baseUrl()}/card/${m.cardToken}`;
  const shareText = `Hi ${m.name}, here is your Strong Fitness Club membership card (Member ID ${m.code}). Show the QR at the front desk: ${cardUrl}`;
  const shareWa = waLink(m.phone, shareText);
  const nextStart = latestGym && latestGym.endDate >= today ? addDays(latestGym.endDate, 1) : today;
  const planOptions = plans.map((p) => ({ id: p.id, name: p.name, months: p.months, price: p.price, kind: p.kind }));
  const age = ageOn(m.dob, today);
  const money = can.takePayments(me.role);
  const pendingWa = msgs.filter((x) => x.channel === "whatsapp" && x.status === "pending");

  return (
    <>
      {sp.created && (
        <div role="status" className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm">
          <p className="font-semibold text-emerald-300">Member {m.code} created.</p>
          <p className="mt-1 text-muted">
            {m.email ? "Welcome email queued. " : "No email given. "}
            {pendingWa.length > 0 ? "Tap “Send on WhatsApp” below to send the welcome message." : ""}
          </p>
        </div>
      )}
      {sp.saved && (
        <p role="status" className="mb-4 rounded-xl bg-emerald-500/10 p-3 text-sm text-emerald-300">
          Changes saved.
        </p>
      )}

      <div className="mb-6 flex flex-col gap-5 sm:flex-row sm:items-center">
        <span className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-2xl bg-card-2 font-display text-3xl text-brand">
          {m.photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- stored data URL
            <img src={m.photo} alt={`${m.name}`} className="h-full w-full object-cover" />
          ) : (
            m.name.slice(0, 1).toUpperCase()
          )}
        </span>
        <div className="min-w-0 flex-1">
          <PageTitle
            title={m.name}
            sub={`${m.code} · ${m.phone}${m.email ? ` · ${m.email}` : ""}`}
            actions={
              can.editMembers(me.role) ? (
                <Link href={`/admin/members/${m.id}/edit`} className="btn btn-secondary">
                  Edit details
                </Link>
              ) : undefined
            }
          />
          <div className="-mt-3 flex flex-wrap items-center gap-2 text-sm">
            <span className={`rounded-md px-2 py-1 font-semibold ${statusClass[status]}`}>{statusLabel[status]}</span>
            {latestGym && <span className="text-muted">{latestGym.planName} till {fmtDate(latestGym.endDate)}</span>}
            {pt && (
              <span className="rounded-md bg-brand-soft px-2 py-1 text-brand">
                PT{pt.trainerId && allTrainers.get(pt.trainerId) ? ` with ${allTrainers.get(pt.trainerId)}` : ""} till {fmtDate(pt.endDate)}
              </span>
            )}
            {money && balance > 0 && <span className="rounded-md bg-red-500/15 px-2 py-1 font-semibold text-red-300">Balance due {rupees(balance)}</span>}
          </div>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <div className="min-w-0 space-y-4">
          <Box title="Membership card">
            <p className="text-sm text-muted">Share the card so the member can show the QR at the front desk.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {shareWa && (
                <a href={shareWa} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
                  Share on WhatsApp
                </a>
              )}
              <a href={`/card/${m.cardToken}`} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
                Open card
              </a>
              <CopyButton text={cardUrl} label="Copy link" />
            </div>
          </Box>

          <Box title="Plans">
            {mships.length === 0 ? (
              <p className="text-sm text-subtle">No plan yet. Add one with “Renew / add plan”.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-subtle">
                    <tr>
                      <th className="py-2 pr-3 font-medium">Plan</th>
                      <th className="py-2 pr-3 font-medium">From</th>
                      <th className="py-2 pr-3 font-medium">To</th>
                      {money && <th className="py-2 text-right font-medium">Price</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {mships.map((x) => (
                      <tr key={x.id} className="border-t border-line">
                        <td className="py-2.5 pr-3">
                          {x.planName}
                          {money && x.discount > 0 && <span className="block text-xs text-subtle">Discount {rupees(x.discount)}</span>}
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">{fmtDate(x.startDate)}</td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">{fmtDate(x.endDate)}</td>
                        {money && <td className="py-2.5 text-right tabular-nums">{rupees(x.price)}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {money && (
              <p className="mt-3 text-sm text-muted">
                Billed {rupees(billed)} · Paid {rupees(paid)}
                {balance > 0 && <span className="text-red-300"> · Due {rupees(balance)}</span>}
              </p>
            )}
          </Box>

          {can.takePayments(me.role) && (
            <Box title="Payments">
              {pays.length === 0 ? (
                <p className="text-sm text-subtle">No payments yet.</p>
              ) : (
                <ul className="divide-y divide-line text-sm">
                  {pays.map((p) => (
                    <li key={p.id} className="py-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className={p.voided ? "text-subtle line-through" : ""}>
                          <span className="font-medium tabular-nums">{rupees(p.amount, { decimals: p.amount % 100 !== 0 })}</span> · {payModeLabel[p.mode]} · {fmtDateTime(p.paidAt)}
                        </span>
                        <a href={`/receipt/${m.cardToken}/${p.id}`} target="_blank" rel="noopener noreferrer" className="link">
                          {docTitle[p.docType]} {p.docNo}
                        </a>
                      </div>
                      <p className="mt-0.5 text-subtle">
                        {p.description}
                        {p.reference ? ` · Ref ${p.reference}` : ""}
                        {p.voided ? ` · Cancelled: ${p.voidReason}` : ""}
                      </p>
                      {can.voidPayments(me.role) && !p.voided && (
                        <details className="mt-2">
                          <summary className="cursor-pointer text-xs text-subtle hover:text-paper">Cancel this payment</summary>
                          <div className="mt-2">
                            <ActionForm action={voidPayment.bind(null, p.id)} submitLabel="Cancel payment" danger>
                              <Field label="Reason">
                                <input name="reason" required className={inputCls} placeholder="e.g. Entered twice" />
                              </Field>
                            </ActionForm>
                          </div>
                        </details>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Box>
          )}

          <Box title="Body measurements">
            {meas.length === 0 ? (
              <p className="text-sm text-subtle">No measurements yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-sm">
                  <thead className="text-left text-subtle">
                    <tr>
                      {["Date", "Weight", "BMI", "Fat %", "Chest", "Waist", "Hips", "Arms", "Thighs", "BP", "Sugar", "Hb", "Fatty liver"].map((h) => (
                        <th key={h} className="py-2 pr-3 font-medium">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {meas.map((x) => {
                      const h = x.height ?? meas.find((y) => y.height)?.height;
                      return (
                        <tr key={x.id} className="border-t border-line tabular-nums">
                          <td className="py-2 pr-3 whitespace-nowrap">{fmtDate(x.takenOn)}</td>
                          <td className="py-2 pr-3">{x.weight ?? "–"}</td>
                          <td className="py-2 pr-3">{x.weight && h ? (x.weight / (h / 100) ** 2).toFixed(1) : "–"}</td>
                          <td className="py-2 pr-3">{x.bodyFat ?? "–"}</td>
                          <td className="py-2 pr-3">{x.chest ?? "–"}</td>
                          <td className="py-2 pr-3">{x.waist ?? "–"}</td>
                          <td className="py-2 pr-3">{x.hips ?? "–"}</td>
                          <td className="py-2 pr-3">{x.arms ?? "–"}</td>
                          <td className="py-2 pr-3">{x.thighs ?? "–"}</td>
                          <td className="py-2 pr-3">{x.bp ?? "–"}</td>
                          <td className="py-2 pr-3">{x.bloodSugar ?? "–"}</td>
                          <td className="py-2 pr-3">{x.hemoglobin ?? "–"}</td>
                          <td className="py-2 pr-3 whitespace-nowrap">{x.fattyLiver ?? "–"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Box>

          <Box title="Visits in the last 30 days">
            {visits.length === 0 ? (
              <p className="text-sm text-subtle">No check-ins yet.</p>
            ) : (
              <>
                <p className="text-sm text-muted">
                  Came on {visits.length} day{visits.length === 1 ? "" : "s"}. Last visit {fmtDate(visits[0].day)}, {fmtTime(visits[0].inAt)}.
                </p>
                <ul aria-label="Last 30 days" className="mt-3 grid grid-cols-10 gap-1.5 sm:grid-cols-[repeat(15,minmax(0,1fr))]">
                  {Array.from({ length: 30 }, (_, i) => addDays(today, i - 29)).map((d) => {
                    const came = visits.some((v) => v.day === d);
                    return (
                      <li key={d} title={`${fmtDate(d)}: ${came ? "came" : "did not come"}`} className={`grid h-8 place-items-center rounded-md text-xs tabular-nums ${came ? "bg-brand font-semibold text-ink" : "bg-white/5 text-subtle"}`}>
                        {Number(d.slice(8))}
                        <span className="sr-only">{came ? " came" : " did not come"}</span>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </Box>

          <Box title="Diet plan">
            {diets.length === 0 ? (
              <p className="text-sm text-subtle">No diet plan yet.</p>
            ) : (
              diets.map(({ d, by }, i) => (
                <details key={d.id} open={i === 0} className="border-t border-line py-2 first:border-0">
                  <summary className="cursor-pointer text-sm">
                    <span className="font-medium">{d.title}</span> <span className="text-subtle">{fmtDate(d.createdAt)}{by ? ` · ${by}` : ""}</span>
                  </summary>
                  <p className="mt-2 text-sm break-words whitespace-pre-wrap text-muted">{d.body}</p>
                </details>
              ))
            )}
            <details className="mt-3 rounded-xl border border-line">
              <summary className="flex min-h-12 cursor-pointer items-center px-4 font-semibold text-brand">{diets.length ? "Write a new one" : "Write a diet plan"}</summary>
              <div className="border-t border-line p-4">
                <ActionForm action={saveDietPlan.bind(null, m.id)} submitLabel="Save diet plan">
                  <Field label="Title">
                    <input name="title" maxLength={80} defaultValue="Diet plan" className={inputCls} />
                  </Field>
                  <Field label="Plan">
                    <textarea name="body" rows={8} required maxLength={3000} defaultValue={diets[0]?.d.body} placeholder={"Early morning:\nBreakfast:\nLunch:\nEvening:\nDinner:"} className={inputCls} />
                  </Field>
                  <label className="flex min-h-11 items-center gap-3 text-sm">
                    <input type="checkbox" name="send" defaultChecked={m.consentWhatsapp} className="h-5 w-5 accent-[#ffc72c]" />
                    Send it to the member on WhatsApp
                  </label>
                </ActionForm>
              </div>
            </details>
          </Box>

          {can.seeMessages(me.role) && (
            <Box title="Messages">
              {msgs.length === 0 ? (
                <p className="text-sm text-subtle">No messages yet.</p>
              ) : (
                <ul className="divide-y divide-line text-sm">
                  {msgs.map((x) => {
                    const wa = x.channel === "whatsapp" ? waLink(x.to, x.body) : null;
                    return (
                      <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                        <span>
                          <span className="font-medium capitalize">{x.template}</span> · {x.channel === "email" ? "Email" : "WhatsApp"} ·{" "}
                          <span className={x.status === "sent" ? "text-emerald-300" : x.status === "failed" ? "text-red-300" : "text-amber-300"}>{x.status}</span>
                          <span className="block text-xs text-subtle">{fmtDateTime(x.createdAt)}</span>
                        </span>
                        {wa && x.status !== "sent" && (
                          <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-secondary !min-h-10 !px-3 text-sm">
                            Send on WhatsApp
                          </a>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
              <p className="mt-3 text-xs text-subtle">
                <Link href="/admin/messages" className="underline">
                  All messages
                </Link>
              </p>
            </Box>
          )}
        </div>

        <div className="min-w-0 space-y-4">
          <PtPanel
            memberId={m.id}
            rows={mships.filter((x) => x.kind === "pt")}
            trainers={activeTrainers}
            allTrainers={allTrainers}
            ptPlans={planOptions.filter((p) => p.kind === "pt")}
            today={today}
            canManage={can.takePayments(me.role)}
            isOwner={me.role === "owner"}
            sheetFor={me.role === "trainer" ? me.id : "all"}
          />
          {can.takePayments(me.role) && (
            <>
              <Disclosure title="Renew / add gym plan">
                <ActionForm action={renewMembership.bind(null, m.id)} submitLabel="Add plan" pendingLabel="Adding…">
                  <PlanPaymentFields plans={planOptions.filter((p) => p.kind === "membership")} defaultStart={nextStart} />
                </ActionForm>
              </Disclosure>
              <Disclosure title="Record a payment">
                <ActionForm action={recordPayment.bind(null, m.id)} submitLabel="Save payment & send receipt" pendingLabel="Saving…">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Amount (₹)" hint={balance > 0 ? `Balance due ${rupees(balance)}` : undefined}>
                      <input name="amountPaid" type="number" min={1} step={1} inputMode="numeric" required defaultValue={balance > 0 ? balance / 100 : undefined} className={inputCls} />
                    </Field>
                    <Field label="Paid by">
                      <select name="mode" className={inputCls}>
                        <option value="cash">Cash</option>
                        <option value="upi">UPI</option>
                        <option value="card">Card</option>
                        <option value="bank">Bank transfer</option>
                      </select>
                    </Field>
                    <Field label="For">
                      <select name="membershipId" className={inputCls}>
                        <option value="">General / other</option>
                        {mships.map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.planName} ({fmtDate(x.startDate)})
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Description">
                      <input name="description" defaultValue="Balance payment" className={inputCls} />
                    </Field>
                    <Field label="Reference" className="sm:col-span-2">
                      <input name="reference" placeholder="UPI / transaction ID (optional)" className={inputCls} />
                    </Field>
                  </div>
                </ActionForm>
              </Disclosure>
            </>
          )}

          <Disclosure title="Add body measurements">
            <ActionForm action={addMeasurement.bind(null, m.id)} submitLabel="Save measurements">
              <Field label="Date">
                <input name="takenOn" type="date" defaultValue={today} max={today} className={inputCls} />
              </Field>
              <MeasurementFields />
              <Field label="Notes">
                <input name="m_notes" className={inputCls} />
              </Field>
              <label className="flex min-h-11 items-center gap-3 text-sm">
                <input type="checkbox" name="send" defaultChecked={m.consentWhatsapp} className="h-5 w-5 accent-[#ffc72c]" />
                Send the report to the member on WhatsApp
              </label>
            </ActionForm>
          </Disclosure>

          <Box title="Details">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              {[
                ["Gender", m.gender ?? "–"],
                ["Date of birth", m.dob ? `${fmtDate(m.dob)}${age != null ? ` (age ${age})` : ""}` : "–"],
                ["Batch", m.batch ?? "–"],
                ["Blood group", m.bloodGroup ?? "–"],
                ["Address", m.address ?? "–"],
                ["Emergency", m.emergencyName ? `${m.emergencyName}${m.emergencyPhone ? `, ${m.emergencyPhone}` : ""}` : "–"],
                ...(m.guardianName ? [["Guardian", m.guardianName]] : []),
                ["Health", m.healthNotes ?? "None noted"],
                ["WhatsApp updates", m.consentWhatsapp ? "Yes" : "No"],
                ["Offers", m.consentOffers ? "Yes" : "No"],
                ["Joined", fmtDate(m.createdAt)],
                ["Terms accepted", fmtDateTime(m.termsAcceptedAt)],
                ...(m.notes ? [["Notes", m.notes]] : []),
              ].map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-subtle">{k}</dt>
                  <dd className="min-w-0 break-words">{v}</dd>
                </div>
              ))}
            </dl>
            {(m.paperFront || m.paperBack) && (
              <div className="mt-4">
                <p className="text-sm text-subtle">Paper form (old register)</p>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  {[m.paperFront, m.paperBack].filter(Boolean).map((src, i) => (
                    // eslint-disable-next-line @next/next/no-img-element -- stored data URL
                    <img key={i} src={src!} alt={i === 0 ? "Front of the paper form" : "Back of the paper form"} className="w-full rounded-lg border border-line bg-white" />
                  ))}
                </div>
              </div>
            )}
            {m.signature && (
              <div className="mt-4">
                <p className="text-sm text-subtle">Signature</p>
                {/* eslint-disable-next-line @next/next/no-img-element -- stored data URL */}
                <img src={m.signature} alt={`Signature of ${m.name}`} className="mt-1 h-20 rounded-lg bg-[#f5f5f4] p-1" />
              </div>
            )}
          </Box>
        </div>
      </div>
    </>
  );
}
