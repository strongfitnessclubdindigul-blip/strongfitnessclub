import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { desc, eq, sql } from "drizzle-orm";
import { can, requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { getWa, waConnected } from "@/lib/admin/whatsapp";
import { fmtDateTime } from "@/lib/admin/util";
import { replyWhatsapp } from "../../_actions/outreach";
import { ActionForm } from "@/components/admin/ActionForm";
import { PageTitle } from "@/components/admin/PageTitle";
import { Field } from "@/components/admin/ui";
import { inputCls } from "@/components/admin/styles";

export const metadata = { title: "WhatsApp inbox" };

export default function InboxPage({ searchParams }: PageProps<"/admin/inbox">) {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-white/5" aria-busy="true" />}>
      <Inbox searchParams={searchParams} />
    </Suspense>
  );
}

async function Inbox({ searchParams }: { searchParams: PageProps<"/admin/inbox">["searchParams"] }) {
  const me = await requireUser();
  if (!can.runFrontDesk(me.role)) redirect("/admin?denied=1");
  const sp = await searchParams;
  const open = typeof sp.wa === "string" && /^\d{8,15}$/.test(sp.wa) ? sp.wa : "";
  const db = await getDb();
  const w = schema.waInbound;
  const latest = db
    .selectDistinctOn([w.waId], {
      waId: w.waId,
      body: w.body,
      type: w.type,
      direction: w.direction,
      at: w.at,
      memberId: w.memberId,
      name: sql<string | null>`(select i.name from wa_inbound i where i.wa_id = ${w.waId} and i.name is not null order by i.at desc limit 1)`.as("contact"),
    })
    .from(w)
    .orderBy(w.waId, desc(w.at), desc(w.id))
    .as("latest");
  const [chats, thread, wa] = await Promise.all([
    db.select().from(latest).orderBy(desc(latest.at)).limit(100),
    open
      ? db
          .select({ m: w, by: schema.users.name })
          .from(w)
          .leftJoin(schema.users, eq(schema.users.id, w.byUser))
          .where(eq(w.waId, open))
          .orderBy(desc(w.at), desc(w.id))
          .limit(100)
      : [],
    getWa(),
  ]);
  const connected = waConnected(wa);
  const chat = chats.find((c) => c.waId === open);
  const lastIn = thread.find((t) => t.m.direction === "in")?.m.at;
  const canReply = Boolean(lastIn && hoursSince(lastIn) < 24);

  return (
    <>
      <PageTitle title="WhatsApp inbox" sub="Messages people send to the gym number, with the chatbot's answers." />
      {!connected && (
        <p className="mb-4 rounded-xl bg-amber-400/10 p-4 text-sm text-amber-200">
          WhatsApp is not connected yet, so no messages arrive here.
          {me.role === "owner" && (
            <>
              {" "}
              <Link href="/admin/settings/whatsapp" className="font-semibold underline underline-offset-4">
                Connect WhatsApp
              </Link>
            </>
          )}
        </p>
      )}
      {chats.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line p-10 text-center text-muted">No conversations yet.</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[20rem_1fr]">
          <ul className={`h-fit divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card ${open ? "hidden lg:block" : ""}`}>
            {chats.map((c) => (
              <li key={c.waId}>
                <Link href={`/admin/inbox?wa=${c.waId}`} aria-current={c.waId === open ? "true" : undefined} className="block px-4 py-3 hover:bg-white/5 aria-[current=true]:bg-white/10">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{c.name ?? `+${c.waId}`}</span>
                    <span className="shrink-0 text-xs text-subtle">{fmtDateTime(c.at)}</span>
                  </span>
                  <span className={`block truncate text-sm ${c.direction === "in" ? "text-brand" : "text-subtle"}`}>
                    {c.direction === "out" ? "Gym: " : ""}
                    {c.body ?? `[${c.type}]`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          {open && chat ? (
            <section className="flex min-w-0 flex-col rounded-2xl border border-line bg-card p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-semibold">{chat.name ?? `+${open}`}</h2>
                  <p className="text-sm text-subtle">
                    +{open}
                    {chat.memberId ? (
                      <>
                        {" · "}
                        <Link href={`/admin/members/${chat.memberId}`} className="link">
                          Member page
                        </Link>
                      </>
                    ) : null}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Link href="/admin/inbox" className="btn btn-secondary !min-h-10 !px-3 text-sm lg:hidden">
                    All chats
                  </Link>
                  <a href={`https://wa.me/${open}`} target="_blank" rel="noopener noreferrer" className="btn btn-secondary !min-h-10 !px-3 text-sm">
                    Open in WhatsApp
                  </a>
                </div>
              </div>
              <ol className="max-h-[60vh] space-y-3 overflow-y-auto">
                {[...thread].reverse().map(({ m, by }) => (
                  <li key={m.id} className={`flex ${m.direction === "out" ? "justify-end" : ""}`}>
                    <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${m.direction === "out" ? "bg-brand-soft" : "bg-ink"}`}>
                      <p className="break-words whitespace-pre-wrap">{m.body ?? `[${m.type}: open WhatsApp to see it]`}</p>
                      <p className="mt-1 text-xs text-subtle">
                        {m.direction === "out" ? `${by ?? "Chatbot"} · ` : ""}
                        {fmtDateTime(m.at)}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="mt-4 border-t border-line pt-4">
                {canReply ? (
                  <ActionForm action={replyWhatsapp.bind(null, open)} submitLabel="Send reply" pendingLabel="Sending…">
                    <Field label="Reply" hint={`The chatbot stays quiet for this person after you reply, unless they type “menu”.`}>
                      <textarea name="body" rows={2} required maxLength={3000} className={inputCls} />
                    </Field>
                  </ActionForm>
                ) : (
                  <p className="text-sm text-muted">Their last message is more than 24 hours old, so Meta blocks free replies from here. Use “Open in WhatsApp”.</p>
                )}
              </div>
            </section>
          ) : (
            <p className="hidden place-items-center rounded-2xl border border-dashed border-line p-10 text-center text-muted lg:grid">Choose a conversation.</p>
          )}
        </div>
      )}
    </>
  );
}

const hoursSince = (d: Date) => (Date.now() - d.getTime()) / 3600_000;
