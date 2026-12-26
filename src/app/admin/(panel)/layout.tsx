import { Suspense } from "react";
import { requireUser, can } from "@/lib/auth";
import { AdminShell, type NavItem } from "@/components/admin/AdminShell";

/**
 * Every signed-in admin page. The session is read inside <Suspense> (required with
 * Cache Components), then the shell renders with the menu for that person's role.
 */
export default function PanelLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

async function Shell({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const r = user.role;
  const nav: NavItem[] = [
    { href: "/admin", label: "Dashboard", icon: "target" },
    ...(can.runFrontDesk(r) ? [{ href: "/admin/attendance", label: "Attendance", icon: "check" }] : []),
    { href: "/admin/members", label: "Members", icon: "users" },
    ...(can.editMembers(r) ? [{ href: "/admin/members/new", label: "New member", icon: "plus" }] : []),
    { href: "/admin/pt", label: r === "trainer" ? "My clients" : "Personal training", icon: "muscle" },
    ...(can.takePayments(r) ? [{ href: "/admin/payments", label: "Payments", icon: "clipboard" }] : []),
    ...(can.runFrontDesk(r)
      ? [
          { group: "Customers", href: "/admin/enquiries", label: "Enquiries", icon: "phone" },
          { href: "/admin/inbox", label: "WhatsApp inbox", icon: "whatsapp" },
          { href: "/admin/messages", label: "Messages to send", icon: "mail" },
        ]
      : []),
    ...(can.manageStaff(r)
      ? [
          { href: "/admin/offers", label: "Offers", icon: "flame" },
          { group: "Manage", href: "/admin/reports", label: "Reports", icon: "scale" },
          { href: "/admin/staff", label: "Staff & trainers", icon: "shield" },
          { href: "/admin/expenses", label: "Inventory & expenses", icon: "clipboard" },
          { href: "/admin/plans", label: "Plans & prices", icon: "trophy" },
          { href: "/admin/settings", label: "Settings", icon: "bolt" },
          { href: "/admin/settings/whatsapp", label: "WhatsApp setup", icon: "whatsapp" },
          { href: "/admin/settings/chatbot", label: "Chatbot", icon: "whatsapp" },
          { href: "/admin/activity", label: "Activity log", icon: "clock" },
        ]
      : []),
    { group: "You", href: "/admin/account", label: "My account", icon: "users" },
  ];
  return (
    <AdminShell user={{ name: user.name, role: user.role }} nav={nav}>
      {children}
    </AdminShell>
  );
}

function ShellSkeleton() {
  return (
    <div className="flex min-h-dvh" aria-busy="true">
      <div className="hidden w-64 shrink-0 border-r border-line bg-ink-2 lg:block" />
      <div className="flex-1 p-6">
        <div className="h-8 w-48 rounded bg-white/5" />
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-white/5" />
          ))}
        </div>
      </div>
    </div>
  );
}
