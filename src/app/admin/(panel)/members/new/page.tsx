import { Suspense } from "react";
import { and, asc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { can, requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { isoDate } from "@/lib/admin/util";
import { gym, terms } from "@/data/gym";
import { PageTitle } from "@/components/admin/PageTitle";
import { NewMemberClient } from "@/components/admin/NewMemberClient";
import { scanConfigured } from "@/lib/admin/scan";

export const metadata = { title: "New member" };

export default function NewMemberPage({ searchParams }: PageProps<"/admin/members/new">) {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-white/5" aria-busy="true" />}>
      <NewMember searchParams={searchParams} />
    </Suspense>
  );
}

async function NewMember({ searchParams }: { searchParams: PageProps<"/admin/members/new">["searchParams"] }) {
  const me = await requireUser();
  if (!can.editMembers(me.role)) redirect("/admin?denied=1");
  const db = await getDb();
  const enquiryId = Number((await searchParams).enquiry);
  const [plans, trainers, [enquiry]] = await Promise.all([
    db.select().from(schema.plans).where(eq(schema.plans.active, true)).orderBy(asc(schema.plans.sort)),
    db.select({ id: schema.users.id, name: schema.users.name }).from(schema.users).where(and(eq(schema.users.role, "trainer"), eq(schema.users.active, true))).orderBy(asc(schema.users.name)),
    Number.isInteger(enquiryId) && enquiryId > 0 && enquiryId <= 2147483647 ? db.select({ name: schema.enquiries.name, phone: schema.enquiries.phone }).from(schema.enquiries).where(eq(schema.enquiries.id, enquiryId)).limit(1) : [],
  ]);
  return (
    <div className="max-w-6xl">
      <PageTitle title="New member" sub="Fill this with the member at the front desk. They sign on the tablet at the end." />
      <NewMemberClient
        initial={enquiry ? { name: enquiry.name ?? undefined, phone: enquiry.phone } : undefined}
        scanReady={scanConfigured()}
        plans={plans.map((p) => ({ id: p.id, name: p.name, months: p.months, price: p.price, kind: p.kind }))}
        trainers={trainers}
        today={isoDate()}
        terms={terms}
        batches={gym.batches.map((b) => `${b.name} (${b.time})`)}
      />
    </div>
  );
}
