import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { and, asc, desc, eq, gte } from "drizzle-orm";
import { can, requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { memberBalances } from "@/lib/admin/dues";
import { baseUrl, waLink } from "@/lib/admin/notify";
import { docTitle } from "@/lib/admin/billing";
import { addDays, ageOn, dueText, fmtDate, fmtDateTime, fmtTime, isoDate, payModeLabel, rupees, statusClass, statusFor, statusLabel } from "@/lib/admin/util";
import { addMeasurement, deletePlan, editPlan, recordPayment, renewMembership, saveDietPlan, voidPayment } from "../../../_actions/members";
import { PageTitle } from "@/components/admin/PageTitle";
import { ActionForm } from "@/components/admin/ActionForm";
import { BalancePaymentFields, MeasurementFields, PlanPaymentFields } from "@/components/admin/FormParts";
import { Field } from "@/components/admin/ui";
import { inputCls } from "@/components/admin/styles";
import { CopyButton } from "@/components/admin/CopyButton";
import { MemberTabs } from "@/components/admin/MemberTabs";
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

  const [plans, mships, pays, meas, msgs, trainerRows, visits, diets, bal] = await Promise.all([
    db.select().from(schema.plans).where(eq(schema.plans.active, true)).orderBy(asc(schema.plans.sort)),
    db.select().from(schema.memberships).where(eq(schema.memberships.memberId, memberId)).orderBy(desc(schema.memberships.endDate)),
    db.select().from(schema.payments).where(eq(schema.payments.memberId, memberId)).orderBy(desc(schema.payments.paidAt)),
    db.select().from(schema.measurements).where(eq(schema.measurements.memberId, memberId)).orderBy(desc(schema.measurements.takenOn), desc(schema.measurements.id)),
    db.select().from(schema.messages).where(eq(schema.messages.memberId, memberId)).orderBy(desc(schema.messages.createdAt)).limit(20),
    db.select({ id: schema.users.id, name: schema.users.name, active: schema.users.active }).from(schema.users).where(eq(schema.users.role, "trainer")).orderBy(asc(schema.users.name)),
    db.select().from(schema.attendance).where(and(eq(schema.attendance.memberId, memberId), gte(schema.attendance.day, addDays(isoDate(), -29)))).orderBy(desc(schema.attendance.day)),
    db.select({ d: schema.dietPlans, by: schema.users.name }).from(schema.dietPlans).leftJoin(schema.users, eq(schema.users.id, schema.dietPlans.byUser)).where(eq(schema.dietPlans.memberId, memberId)).orderBy(desc(schema.dietPlans.id)).limit(5),
    memberBalances(memberId),
  ]);
  const allTrainers = new Map(trainerRows.map((t) => [t.id, t.name]));
  const activeTrainers = trainerRows.filter((t) => t.active).map((t) => ({ id: t.id, name: t.name }));

  const today = isoDate();
  const latestGym = mships.find((x) => x.kind === "membership");
  const status = statusFor(latestGym?.endDate, today);
  const pt = mships.find((x) => x.kind === "pt" && !x.stoppedAt && x.startDate <= today && x.endDate >= today);
  const billed = mships.reduce((s, x) => s + x.price, 0);
  const paid = pays.filter((p) => !p.voided).reduce((s, p) => s + (p.base ?? p.amount), 0);
  const unpaid = bal.filter((b) => b.due > 0).sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"));
  const balance = unpaid.reduce((s, b) => s + b.due, 0);
  const nextDue = unpaid[0] ? dueText(unpaid[0].dueDate, today) : null;
  const fixed = m.fixedPrice != null && m.fixedPlanId ? { planId: m.fixedPlanId, price: m.fixedPrice, note: m.fixedNote } : null;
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
            {money && balance > 0 && <span className="rounded-md bg-red-500/15 px-2 py-1 font-semibold text-red-300">Balance {rupees(balance)}, {nextDue?.text.toLowerCase()}</span>}
            {money && fixed && <span className="rounded-md bg-white/10 px-2 py-1 text-muted">Special price {rupees(fixed.price)}{fixed.note ? ` (${fixed.note})` : ""}</span>}
          </div>
        </div>
      </div>

      <MemberTabs id={m.id} active="overview" />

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
              <ul className="divide-y divide-line text-sm">
                {mships.map((x) => {
                  const b = bal.find((y) => y.membershipId === x.id);
                  const d = b?.due ? dueText(b.dueDate, today) : null;
                  return (
                    <li key={x.id} className="py-3 first:pt-0">
                      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                        <div>
                          <p className="font-medium">{x.planName}</p>
                          <p className="text-muted">
                            {fmtDate(x.startDate)} to {fmtDate(x.endDate)}
                          </p>
                        </div>
                        {money && b && (
                          <div className="text-right tabular-nums">
                            <p className="font-medium">{rupees(x.price)}</p>
                            {x.discount > 0 && <p className="text-xs text-subtle">Normal price {rupees(x.price + x.discount)}</p>}
                          </div>
                        )}
                      </div>
                      {money && x.priceNote && <p className="mt-0.5 text-subtle">Special price: {x.priceNote}</p>}
                      {money && b && b.due > 0 && d && (
                        <p className={`mt-2 rounded-lg px-3 py-2 ${d.late ? "bg-red-500/10 text-red-300" : "bg-amber-400/10 text-amber-300"}`}>
                          Paid {rupees(b.paid)}, balance <strong className="tabular-nums">{rupees(b.due)}</strong>
                          {b.dueDate ? ` by ${fmtDate(b.dueDate)} (${d.text.toLowerCase()})` : ". No date set for the balance"}
                        </p>
                      )}
                      {money && b && (me.role === "owner" || b.due > 0) && (
                        <details className="mt-2">
                          <summary className="cursor-pointer text-xs text-subtle hover:text-paper">{me.role === "owner" ? "Correct this plan" : "Change the balance date"}</summary>
                          <div className="mt-3 space-y-4">
                            <ActionForm action={editPlan.bind(null, x.id)} submitLabel="Save changes" resetOnSuccess={false}>
                              <div className="grid gap-4 sm:grid-cols-2">
                                {me.role === "owner" && (
                                  <>
                                    <Field label="From">
                                      <input name="startDate" type="date" required defaultValue={x.startDate} className={inputCls} />
                                    </Field>
                                    <Field label="To">
                                      <input name="endDate" type="date" required defaultValue={x.endDate} className={inputCls} />
                                    </Field>
                                    <Field label="Price (₹)">
                                      <input name="price" type="number" min={0} step="0.01" required defaultValue={x.price / 100} className={inputCls} />
                                    </Field>
                                    <Field label="Reason for a special price">
                                      <input name="priceNote" maxLength={100} defaultValue={x.priceNote ?? ""} className={inputCls} />
                                    </Field>
                                  </>
                                )}
                                <Field label="Balance to be paid by">
                                  <input name="dueDate" type="date" defaultValue={x.dueDate ?? ""} className={inputCls} />
                                </Field>
                              </div>
                            </ActionForm>
                            {me.role === "owner" && x.kind === "membership" && (
                              <ActionForm action={deletePlan.bind(null, x.id)} submitLabel="Delete this plan" danger>
                                <p className="text-sm text-subtle">For a plan added by mistake. Only possible when no payment is linked to it.</p>
                              </ActionForm>
                            )}
                          </div>
                        </details>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            {money && (
              <p className="mt-3 text-sm text-muted">
                Billed {rupees(billed)} · Paid {rupees(paid)}
                {balance > 0 && <span className="text-red-300"> · Due {rupees(balance)}</span>}
              </p>
            )}
          </Box>

          {can.takePayments(me.role) && (
            <Box
              title="Payments"
              action={
                <Link href={`/admin/payments/new?member=${m.id}`} className="link text-sm">
                  Add payment
                </Link>
              }
            >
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
                  <PlanPaymentFields plans={planOptions.filter((p) => p.kind === "membership")} defaultStart={nextStart} today={today} fixed={fixed} />
                </ActionForm>
              </Disclosure>
              <Disclosure title="Record a payment">
                <ActionForm action={recordPayment.bind(null, m.id)} submitLabel="Save payment & send receipt" pendingLabel="Saving…">
                  <BalancePaymentFields today={today} plans={unpaid.map((b) => ({ id: b.membershipId, label: `${b.planName} (${fmtDate(b.startDate)})`, due: b.due }))} />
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
                ["Gym time", m.batch ?? "–"],
                ["Blood group", m.bloodGroup ?? "–"],
                ["Address", m.address ?? "–"],
                ...(m.altPhone ? [["Other number", m.altPhone]] : []),
                ["Emergency 1", [m.emergencyName, m.emergencyPhone].filter(Boolean).join(", ") || "–"],
                ["Emergency 2", [m.emergency2Name, m.emergency2Phone].filter(Boolean).join(", ") || "–"],
                ...(can.editMembers(me.role) ? [["ID proof", m.idType ?? (m.idPhoto ? "Photo saved" : "Not collected")]] : []),
                ...(m.extra ?? []).map((x) => [x.label, x.value]),
                ...(m.guardianName ? [["Guardian", m.guardianName]] : []),
                ["Health", m.healthNotes ?? "None noted"],
                ["WhatsApp updates", m.consentWhatsapp ? "Yes" : "No"],
                ["Offers", m.consentOffers ? "Yes" : "No"],
                ["Joined", fmtDate(m.createdAt)],
                ["Terms accepted", fmtDateTime(m.termsAcceptedAt)],
                ...(m.notes ? [["Notes", m.notes]] : []),
              ].map(([k, v], i) => (
                <div key={i} className="contents">
                  <dt className="text-subtle">{k}</dt>
                  <dd className="min-w-0 break-words">{v}</dd>
                </div>
              ))}
            </dl>
            {m.idPhoto && can.editMembers(me.role) && (
              <details className="mt-4">
                <summary className="cursor-pointer text-sm text-subtle hover:text-paper">Show the ID photo</summary>
                {/* eslint-disable-next-line @next/next/no-img-element -- stored data URL */}
                <img src={m.idPhoto} alt={`ID proof of ${m.name}`} className="mt-2 w-full rounded-lg border border-line bg-white" />
              </details>
            )}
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
