import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import QRCode from "qrcode";
import { connection } from "next/server";
import { getDb, schema } from "@/lib/db";
import { memberBalances } from "@/lib/admin/dues";
import { dayNames, isRest, planDay } from "@/lib/admin/workout";
import { getSettings } from "@/lib/admin/settings";
import { fmtDate, fmtTime, isoDate, rupees, statusFor, statusLabel } from "@/lib/admin/util";
import { gym, images } from "@/data/gym";
import { PrintButton } from "@/components/admin/PrintButton";

export const metadata: Metadata = {
  title: "Membership card",
  robots: { index: false, follow: false },
};

/** The member's digital card. Opened from the WhatsApp / email link; the QR is scanned at the front desk. */
export default function CardPage({ params }: PageProps<"/card/[token]">) {
  return (
    <main id="main" className="grid min-h-dvh place-items-center bg-ink px-4 py-10">
      <Suspense fallback={<div className="aspect-[1/1.45] w-full max-w-sm rounded-3xl bg-white/5" aria-busy="true" />}>
        <Card params={params} />
      </Suspense>
    </main>
  );
}

async function Card({ params }: { params: PageProps<"/card/[token]">["params"] }) {
  await connection();
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{16,40}$/.test(token)) notFound();
  const db = await getDb();
  const m = (await db.select().from(schema.members).where(eq(schema.members.cardToken, token)).limit(1))[0];
  if (!m) notFound();
  const today = isoDate();
  const [mships, visits, pays, s, bal, [workout], [diet]] = await Promise.all([
    db.select().from(schema.memberships).where(eq(schema.memberships.memberId, m.id)).orderBy(desc(schema.memberships.endDate)),
    db.select({ day: schema.attendance.day, inAt: schema.attendance.inAt }).from(schema.attendance).where(and(eq(schema.attendance.memberId, m.id), gte(schema.attendance.day, `${today.slice(0, 8)}01`))).orderBy(desc(schema.attendance.day)),
    db.select().from(schema.payments).where(and(eq(schema.payments.memberId, m.id), eq(schema.payments.voided, false))).orderBy(desc(schema.payments.paidAt)).limit(6),
    getSettings(),
    memberBalances(m.id),
    db.select().from(schema.workoutPlans).where(eq(schema.workoutPlans.memberId, m.id)).orderBy(desc(schema.workoutPlans.id)).limit(1),
    db.select().from(schema.dietPlans).where(eq(schema.dietPlans.memberId, m.id)).orderBy(desc(schema.dietPlans.id)).limit(1),
  ]);
  const unpaid = bal.filter((b) => b.due > 0);
  const owed = unpaid.reduce((t, b) => t + b.due, 0);
  const owedBy = unpaid.map((b) => b.dueDate).filter(Boolean).sort()[0];
  const todayWork = workout ? workout.days[planDay(workout, today).index] : undefined;
  const latest = mships.find((x) => x.kind === "membership");
  const pt = mships.find((x) => x.kind === "pt" && !x.stoppedAt && x.startDate <= today && x.endDate >= today);
  const ptInfo = pt
    ? (
        await db
          .select({
            trainer: schema.users.name,
            next: sql<string | null>`(select s.next_workout from pt_sessions s where s.membership_id = ${schema.memberships.id} and s.next_workout is not null order by s.day desc limit 1)`,
          })
          .from(schema.memberships)
          .leftJoin(schema.users, eq(schema.users.id, schema.memberships.trainerId))
          .where(eq(schema.memberships.id, pt.id))
      )[0]
    : null;
  const status = statusFor(latest?.endDate, today);
  const ok = status === "active" || status === "expiring";
  const qr = await QRCode.toString(`SFC:${m.code}:${m.cardToken}`, { type: "svg", margin: 1, color: { dark: "#0a0a0a", light: "#ffffff" }, errorCorrectionLevel: "M" });

  return (
    <div className="w-full max-w-sm">
      <article className="overflow-hidden rounded-3xl border border-white/10 bg-[#111] shadow-pop" aria-label={`Membership card for ${m.name}`}>
        <div className="flex items-center gap-3 bg-brand px-5 py-4 text-ink">
          <Image src={images.logo} alt="" width={44} height={44} className="rounded-full" />
          <div className="leading-tight">
            <p className="font-display text-lg">{gym.name}</p>
            <p className="text-xs font-semibold">Membership card</p>
          </div>
        </div>
        <div className="flex items-center gap-4 px-5 pt-5">
          <span className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-2xl bg-card-2 font-display text-2xl text-brand">
            {m.photo ? (
              // eslint-disable-next-line @next/next/no-img-element -- stored data URL
              <img src={m.photo} alt="" className="h-full w-full object-cover" />
            ) : (
              m.name.slice(0, 1).toUpperCase()
            )}
          </span>
          <div className="min-w-0">
            <h1 className="truncate font-display text-xl">{m.name}</h1>
            <p className="font-mono text-lg tracking-wider text-brand">{m.code}</p>
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-3 px-5 pt-4 text-sm">
          <div>
            <dt className="text-subtle">Plan</dt>
            <dd className="font-medium">{latest?.planName ?? "–"}</dd>
          </div>
          <div>
            <dt className="text-subtle">Valid till</dt>
            <dd className="font-medium">{latest ? fmtDate(latest.endDate) : "–"}</dd>
          </div>
        </dl>
        <p className={`mx-5 mt-4 rounded-lg px-3 py-2 text-center text-sm font-semibold ${ok ? "bg-emerald-500/15 text-emerald-300" : "bg-red-500/15 text-red-300"}`}>
          {ok ? "Active member" : status === "none" ? "No active plan" : `${statusLabel[status]}: please renew at the front desk`}
        </p>
        <div className="m-5 rounded-2xl bg-white p-4">
          <div className="mx-auto w-full max-w-[240px] [&>svg]:h-auto [&>svg]:w-full" role="img" aria-label="Membership QR code" dangerouslySetInnerHTML={{ __html: qr }} />
          <p className="mt-2 text-center text-xs text-[#444]">Show this at the front desk</p>
        </div>
      </article>
      <div className="mt-4 space-y-3 text-sm print:hidden">
        {owed > 0 && (
          <p className="rounded-2xl border border-amber-400/40 bg-amber-400/10 p-4 text-amber-200">
            Balance to pay: <strong className="tabular-nums">{rupees(owed)}</strong>
            {owedBy ? ` by ${fmtDate(owedBy)}` : ""}
          </p>
        )}
        {(status !== "active" || owed > 0) && (s.upiId || s.bankAccount || s.paymentQr) && (
          <section className="rounded-2xl border border-brand/50 bg-card p-5">
            <h2 className="font-semibold">{status !== "active" ? "Renew your plan" : "Pay the balance"}</h2>
            <p className="mt-1 text-muted">Pay here, then send us the screenshot on WhatsApp ({gym.phone}).</p>
            {s.upiId && (
              <p className="mt-3">
                UPI: <span className="font-semibold select-all">{s.upiId}</span>
                <a href={`upi://pay?pa=${encodeURIComponent(s.upiId)}&pn=${encodeURIComponent(s.upiName || gym.name)}&cu=INR&tn=${encodeURIComponent(`${m.code} payment`)}`} className="btn btn-primary mt-2 w-full sm:hidden">
                  Open UPI app
                </a>
              </p>
            )}
            {s.paymentQr && (
              // eslint-disable-next-line @next/next/no-img-element -- stored data URL
              <img src={s.paymentQr} alt="Payment QR code" className="mt-3 w-full max-w-56 rounded-xl bg-white p-2" />
            )}
            {s.bankAccount && (
              <p className="mt-3 text-muted">
                {s.bankName} account <span className="text-paper select-all">{s.bankAccount}</span>, IFSC <span className="text-paper select-all">{s.bankIfsc}</span>
              </p>
            )}
          </section>
        )}
        {pt && (
          <section className="rounded-2xl border border-line bg-card p-5">
            <h2 className="font-semibold">Personal training</h2>
            <p className="mt-1 text-muted">
              {ptInfo?.trainer ? `With ${ptInfo.trainer}, till ` : "Till "}
              {fmtDate(pt.endDate)}
            </p>
            {ptInfo?.next && <p className="mt-1">Next workout: {ptInfo.next}</p>}
          </section>
        )}
        {workout && (
          <section className="rounded-2xl border border-line bg-card p-5">
            <h2 className="font-semibold">Today&apos;s workout</h2>
            {isRest(todayWork) ? (
              <p className="mt-1 text-muted">Rest day. Recover well.</p>
            ) : (
              <>
                {todayWork!.muscles.length > 0 && <p className="mt-1 font-medium text-brand">{todayWork!.muscles.join(", ")}</p>}
                <p className="mt-1 whitespace-pre-wrap text-muted">{todayWork!.work}</p>
              </>
            )}
            <details className="mt-3">
              <summary className="min-h-10 cursor-pointer text-brand">{workout.title}: this week</summary>
              <ul className="mt-2 divide-y divide-line">
                {dayNames.map((d, i) => {
                  const x = workout.days[planDay(workout, today).week * 7 + i];
                  return (
                    <li key={d} className="py-2">
                      <p className="font-medium">
                        {d} <span className="font-normal text-subtle">{isRest(x) ? "Rest" : x.muscles.join(", ")}</span>
                      </p>
                      {x?.work && <p className="whitespace-pre-wrap text-muted">{x.work}</p>}
                    </li>
                  );
                })}
              </ul>
              {workout.notes && <p className="mt-2 text-muted">{workout.notes}</p>}
            </details>
          </section>
        )}
        {diet && (
          <details className="rounded-2xl border border-line bg-card p-5">
            <summary className="cursor-pointer font-semibold">{diet.title}</summary>
            <p className="mt-2 whitespace-pre-wrap text-muted">{diet.body}</p>
          </details>
        )}
        <section className="rounded-2xl border border-line bg-card p-5">
          <h2 className="font-semibold">Visits this month</h2>
          <p className="mt-1 text-muted">{visits.length ? `${visits.length} day${visits.length === 1 ? "" : "s"}. Last on ${fmtDate(visits[0].day)} at ${fmtTime(visits[0].inAt)}.` : "No visits yet this month."}</p>
        </section>
        {pays.length > 0 && (
          <section className="rounded-2xl border border-line bg-card p-5">
            <h2 className="font-semibold">Receipts</h2>
            <ul className="mt-1 divide-y divide-line">
              {pays.map((p) => (
                <li key={p.id}>
                  <a href={`/receipt/${m.cardToken}/${p.id}`} className="flex min-h-11 items-center justify-between gap-3 hover:text-brand">
                    <span>{fmtDate(p.paidAt)}</span>
                    <span className="tabular-nums">{rupees(p.amount)}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <div className="mt-4 flex justify-center gap-2 print:hidden">
        <PrintButton label="Print / save as PDF" />
      </div>
      <p className="mt-3 text-center text-xs text-subtle print:hidden">Tip: add this page to your home screen so the card is always one tap away.</p>
    </div>
  );
}
