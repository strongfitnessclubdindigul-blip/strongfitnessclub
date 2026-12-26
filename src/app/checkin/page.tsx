import type { Metadata } from "next";
import Image from "next/image";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { Suspense } from "react";
import { eq } from "drizzle-orm";
import { getUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { deskCodeValid } from "@/lib/admin/attendance";
import { gym, images } from "@/data/gym";
import { forgetMember, selfCheckIn, staffSelfCheckIn } from "@/app/admin/_actions/attendance";
import { ActionForm } from "@/components/admin/ActionForm";
import { Field } from "@/components/admin/ui";
import { inputCls } from "@/components/admin/styles";

export const metadata: Metadata = { title: "Check in", robots: { index: false, follow: false } };

/** Opened by scanning the front-desk QR with a phone camera. */
export default function CheckInPage({ searchParams }: PageProps<"/checkin">) {
  return (
    <main id="main" className="grid min-h-dvh place-items-center bg-ink px-4 py-10">
      <div className="w-full max-w-sm rounded-3xl border border-line bg-card p-6">
        <div className="mb-5 flex items-center gap-3">
          <Image src={images.logo} alt="" width={44} height={44} className="rounded-full" />
          <div>
            <h1 className="font-display text-xl">Check in</h1>
            <p className="text-sm text-subtle">{gym.name}</p>
          </div>
        </div>
        <Suspense fallback={<div className="h-48 rounded-xl bg-white/5" aria-busy="true" />}>
          <CheckIn searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function CheckIn({ searchParams }: { searchParams: PageProps<"/checkin">["searchParams"] }) {
  await connection();
  const c = (await searchParams).c;
  const code = typeof c === "string" ? c : "";
  if (!(await deskCodeValid(code))) return <p className="text-muted">Scan the QR on the front-desk screen to check in. The code changes every minute, so scan it again if this page was already open.</p>;

  const staff = await getUser();
  if (staff)
    return (
      <ActionForm action={staffSelfCheckIn.bind(null, code)} submitLabel={`Check in as ${staff.name}`} pendingLabel="Checking in…" resetOnSuccess={false}>
        <p className="text-sm text-muted">You are signed in to the admin on this phone. Scan again when you leave.</p>
      </ActionForm>
    );

  const token = (await cookies()).get("sfc_member")?.value;
  const db = await getDb();
  const known = token ? (await db.select({ name: schema.members.name, code: schema.members.code }).from(schema.members).where(eq(schema.members.cardToken, token)).limit(1))[0] : undefined;
  if (known)
    return (
      <>
        <ActionForm action={selfCheckIn.bind(null, code)} submitLabel={`Check in as ${known.name}`} pendingLabel="Checking in…" resetOnSuccess={false}>
          <input type="hidden" name="known" value="on" />
          <p className="text-sm text-muted">Member ID {known.code}. Scan again when you leave.</p>
        </ActionForm>
        <form action={forgetMember} className="mt-4">
          <button type="submit" className="min-h-11 text-sm text-subtle underline underline-offset-4">
            Not you? Use another Member ID
          </button>
        </form>
      </>
    );

  return (
    <ActionForm action={selfCheckIn.bind(null, code)} submitLabel="Check in" pendingLabel="Checking in…" resetOnSuccess={false}>
      <Field label="Member ID" hint="It is on your membership card, like SFC-0012.">
        <input name="code" required autoCapitalize="characters" autoComplete="off" className={inputCls} />
      </Field>
      <Field label="Mobile number">
        <input name="phone" type="tel" inputMode="tel" autoComplete="tel" required className={inputCls} />
      </Field>
      <p className="text-sm text-subtle">Only needed the first time on this phone.</p>
    </ActionForm>
  );
}
