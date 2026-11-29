import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { eq } from "drizzle-orm";
import { can, requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { isoDate } from "@/lib/admin/util";
import { gym } from "@/data/gym";
import { updateMember } from "../../../../_actions/members";
import { PageTitle } from "@/components/admin/PageTitle";
import { MemberForm } from "@/components/admin/MemberForm";

export const metadata = { title: "Edit member" };

export default function EditMemberPage({ params }: PageProps<"/admin/members/[id]/edit">) {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-white/5" aria-busy="true" />}>
      <EditMember params={params} />
    </Suspense>
  );
}

async function EditMember({ params }: { params: PageProps<"/admin/members/[id]/edit">["params"] }) {
  const me = await requireUser();
  const { id } = await params;
  const memberId = Number(id);
  if (!can.editMembers(me.role)) redirect(`/admin/members/${memberId}`);
  const db = await getDb();
  const m = (await db.select().from(schema.members).where(eq(schema.members.id, memberId)).limit(1))[0];
  if (!m) notFound();
  return (
    <div className="max-w-3xl">
      <PageTitle
        title={`Edit ${m.name}`}
        sub={m.code}
        actions={
          <Link href={`/admin/members/${m.id}`} className="btn btn-secondary">
            Cancel
          </Link>
        }
      />
      <MemberForm
        mode="edit"
        action={updateMember.bind(null, m.id)}
        today={isoDate()}
        batches={gym.batches.map((b) => `${b.name} (${b.time})`)}
        defaults={m}
      />
    </div>
  );
}
