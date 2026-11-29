import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { count } from "drizzle-orm";
import { dbConfigured, getDb, schema } from "@/lib/db";
import { DbSetupNotice } from "@/components/admin/DbSetupNotice";
import { AuthCard } from "../auth-card";
import { SetupForm } from "./setup-form";

export const metadata = { title: "First-time setup" };

export default function SetupPage() {
  return (
    <AuthCard title="Create the owner account" subtitle="This screen appears only once, before any account exists.">
      <Suspense fallback={<div className="h-80" aria-busy="true" />}>
        <Gate />
      </Suspense>
    </AuthCard>
  );
}

async function Gate() {
  await connection();
  if (!dbConfigured()) return <DbSetupNotice />;
  const db = await getDb();
  const [{ n }] = await db.select({ n: count() }).from(schema.users);
  if (n > 0) redirect("/admin/login");
  return <SetupForm />;
}
