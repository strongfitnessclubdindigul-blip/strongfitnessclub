import Link from "next/link";
import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { isoDate } from "@/lib/admin/util";
import { createStaff } from "../../../_actions/staff";
import { ActionForm } from "@/components/admin/ActionForm";
import { PageTitle } from "@/components/admin/PageTitle";
import { StaffFields } from "@/components/admin/StaffFields";

export const metadata = { title: "Add a person" };

export default function NewStaffPage() {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-white/5" aria-busy="true" />}>
      <NewStaff />
    </Suspense>
  );
}

async function NewStaff() {
  await requireRole("owner");
  return (
    <div className="max-w-3xl">
      <PageTitle
        title="Add a person"
        sub="For staff and trainers, a temporary password is shown once after saving."
        actions={
          <Link href="/admin/staff" className="btn btn-secondary">
            All staff
          </Link>
        }
      />
      <ActionForm action={createStaff} submitLabel="Add person">
        <StaffFields today={isoDate()} isNew />
      </ActionForm>
    </div>
  );
}
