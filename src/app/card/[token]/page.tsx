import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { desc, eq } from "drizzle-orm";
import QRCode from "qrcode";
import { connection } from "next/server";
import { getDb, schema } from "@/lib/db";
import { fmtDate, isoDate, statusFor, statusLabel } from "@/lib/admin/util";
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
  const latest = (
    await db.select().from(schema.memberships).where(eq(schema.memberships.memberId, m.id)).orderBy(desc(schema.memberships.endDate)).limit(5)
  ).find((x) => x.kind === "membership");
  const status = statusFor(latest?.endDate, isoDate());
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
      <div className="mt-4 flex justify-center gap-2 print:hidden">
        <PrintButton label="Print / save as PDF" />
      </div>
      <p className="mt-3 text-center text-xs text-subtle print:hidden">Tip: add this page to your home screen so the card is always one tap away.</p>
    </div>
  );
}
