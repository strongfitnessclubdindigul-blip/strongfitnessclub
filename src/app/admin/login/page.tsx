import { Suspense } from "react";
import { redirect } from "next/navigation";
import { count } from "drizzle-orm";
import { connection } from "next/server";
import { dbConfigured, getDb, schema } from "@/lib/db";
import { DbSetupNotice } from "@/components/admin/DbSetupNotice";
import { getUser } from "@/lib/auth";
import { AuthCard } from "../auth-card";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <AuthCard title="Staff sign in" subtitle="Owner, staff and trainers sign in here.">
      <Suspense fallback={<div className="h-64" aria-busy="true" />}>
        <Gate />
      </Suspense>
    </AuthCard>
  );
}

async function Gate() {
  await connection();
  if (!dbConfigured()) return <DbSetupNotice />;
  if (await getUser()) redirect("/admin");
  const db = await getDb();
  const [{ n }] = await db.select({ n: count() }).from(schema.users);
  if (n === 0) redirect("/admin/setup");
  return <LoginForm />;
}
