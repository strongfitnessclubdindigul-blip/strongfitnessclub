import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { can, requireUser } from "@/lib/auth";
import { DeskQr } from "@/components/admin/DeskQr";
import { PageTitle } from "@/components/admin/PageTitle";

export const metadata = { title: "Check-in screen" };

export default function DisplayPage() {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-white/5" aria-busy="true" />}>
      <Display />
    </Suspense>
  );
}

async function Display() {
  const me = await requireUser();
  if (!can.runFrontDesk(me.role)) redirect("/admin?denied=1");
  return (
    <>
      <PageTitle
        title="Check-in screen"
        sub="Keep this open on a tablet at the front desk. The code changes every minute, so a photo of it won't work from home."
        actions={
          <Link href="/admin/attendance" className="btn btn-secondary">
            Back to attendance
          </Link>
        }
      />
      <DeskQr />
    </>
  );
}
