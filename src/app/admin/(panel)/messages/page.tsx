import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { desc, eq } from "drizzle-orm";
import { can, requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { emailConfigured, waLink } from "@/lib/admin/notify";
import { fmtDateTime } from "@/lib/admin/util";
import { markMessageSent, retryMessage, skipMessage } from "../../_actions/manage";
import { PageTitle } from "@/components/admin/PageTitle";

export const metadata = { title: "Messages" };

const statusCls = { pending: "text-amber-300", sent: "text-emerald-300", failed: "text-red-300", skipped: "text-subtle" } as const;

export default function MessagesPage({ searchParams }: PageProps<"/admin/messages">) {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-white/5" aria-busy="true" />}>
      <Messages searchParams={searchParams} />
    </Suspense>
  );
}

async function Messages({ searchParams }: { searchParams: PageProps<"/admin/messages">["searchParams"] }) {
  const me = await requireUser();
  if (!can.seeMessages(me.role)) redirect("/admin?denied=1");
  const sp = await searchParams;
  const show = sp.show === "all" ? "all" : "pending";
  const db = await getDb();
  const emailOn = await emailConfigured();
  const rows = await db
    .select({ m: schema.messages, name: schema.members.name })
    .from(schema.messages)
    .leftJoin(schema.members, eq(schema.members.id, schema.messages.memberId))
    .where(show === "pending" ? eq(schema.messages.status, "pending") : undefined)
    .orderBy(desc(schema.messages.createdAt))
    .limit(300);

  return (
    <>
      <PageTitle
        title="Messages"
        sub={show === "pending" ? `${rows.length} waiting to be sent` : "Everything sent or queued"}
        actions={
          <Link href={show === "pending" ? "/admin/messages?show=all" : "/admin/messages"} className="btn btn-secondary">
            {show === "pending" ? "Show all" : "Show waiting only"}
          </Link>
        }
      />
      <p className="mb-4 rounded-xl border border-line bg-card p-4 text-sm text-muted">
        WhatsApp: tap <span className="font-semibold text-paper">Send on WhatsApp</span>, press send in WhatsApp, then come back and tap <span className="font-semibold text-paper">Mark sent</span>. With WhatsApp connected and templates approved, this happens by itself.
        {!emailOn && " Email is not connected yet; tap Retry after connecting it in Settings."}
      </p>

      {rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line p-10 text-center text-muted">Nothing waiting. All caught up.</p>
      ) : (
        <ul className="space-y-3">
          {rows.map(({ m, name }) => {
            const wa = m.channel === "whatsapp" ? waLink(m.to, m.body) : null;
            return (
              <li key={m.id} className="rounded-2xl border border-line bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">
                      <span className="capitalize">{m.template}</span> · {m.channel === "email" ? "Email" : "WhatsApp"} to{" "}
                      {m.memberId ? (
                        <Link href={`/admin/members/${m.memberId}`} className="hover:text-brand">
                          {name}
                        </Link>
                      ) : (
                        m.to
                      )}
                    </p>
                    <p className="text-sm text-subtle">
                      {m.to} · {fmtDateTime(m.createdAt)} · <span className={statusCls[m.status]}>{m.status}</span>
                      {m.error && m.status !== "sent" ? ` · ${m.error}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {wa && m.status !== "sent" && (
                      <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-primary !min-h-10 !px-3 text-sm">
                        Send on WhatsApp
                      </a>
                    )}
                    {m.status !== "sent" && (
                      <form action={markMessageSent.bind(null, m.id)}>
                        <button type="submit" className="btn btn-secondary !min-h-10 !px-3 text-sm">
                          Mark sent
                        </button>
                      </form>
                    )}
                    {m.channel === "email" && m.status !== "sent" && (
                      <form action={retryMessage.bind(null, m.id)}>
                        <button type="submit" className="btn btn-secondary !min-h-10 !px-3 text-sm">
                          Retry
                        </button>
                      </form>
                    )}
                    {m.status === "pending" && (
                      <form action={skipMessage.bind(null, m.id)}>
                        <button type="submit" className="btn btn-secondary !min-h-10 !px-3 text-sm text-muted">
                          Skip
                        </button>
                      </form>
                    )}
                  </div>
                </div>
                <details className="mt-2">
                  <summary className="cursor-pointer text-sm text-subtle hover:text-paper">Show message</summary>
                  <pre className="mt-2 rounded-lg bg-ink p-3 font-sans text-sm whitespace-pre-wrap text-muted">{m.body}</pre>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
