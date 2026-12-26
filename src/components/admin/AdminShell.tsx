"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { images } from "@/data/gym";
import { logout } from "@/app/admin/_actions/auth";
import { Icon } from "../Icon";

/** `group` starts a new titled section of the menu. */
export type NavItem = { href: string; label: string; icon: string; group?: string };

const roleLabel = { owner: "Owner", staff: "Staff", trainer: "Trainer" } as const;

/** Sidebar on laptops / landscape tablets, top bar + slide-down menu on phones and portrait tablets. */
export function AdminShell({ user, nav, children }: { user: { name: string; role: keyof typeof roleLabel }; nav: NavItem[]; children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  // The most specific matching menu item is the active one (so "New member" wins over "Members")
  const activeHref = nav
    .map((n) => n.href)
    .filter((h) => (h === "/admin" ? pathname === "/admin" : pathname === h || pathname.startsWith(`${h}/`)))
    .sort((x, y) => y.length - x.length)[0];
  const isActive = (href: string) => href === activeHref;

  const links = (
    <ul className="space-y-0.5">
      {nav.map((n) => (
        <li key={n.href}>
          {n.group && <p className="px-3 pt-4 pb-1 text-xs text-subtle">{n.group}</p>}
          <Link
            href={n.href}
            onClick={() => setOpen(false)}
            aria-current={isActive(n.href) ? "page" : undefined}
            className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-[0.95rem] text-muted transition-colors hover:bg-white/5 hover:text-paper aria-[current=page]:bg-brand aria-[current=page]:font-semibold aria-[current=page]:text-ink"
          >
            <Icon name={n.icon} className="h-5 w-5 shrink-0" />
            {n.label}
          </Link>
        </li>
      ))}
    </ul>
  );

  const userBox = (
    <div className="border-t border-line pt-4">
      <p className="truncate font-semibold">{user.name}</p>
      <p className="text-sm text-subtle">{roleLabel[user.role]}</p>
      <div className="mt-3 flex gap-2">
        <Link href="/" className="btn btn-secondary !min-h-10 flex-1 !px-3 text-sm" target="_blank">
          Website
        </Link>
        <form action={logout} className="flex-1">
          <button type="submit" className="btn btn-secondary !min-h-10 w-full !px-3 text-sm">
            Sign out
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="lg:flex">
      {/* Desktop / landscape tablet sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-ink-2 p-4 lg:flex">
        <Link href="/admin" className="mb-6 flex items-center gap-2.5 px-1">
          <Image src={images.logo} alt="" width={36} height={36} className="rounded-full" />
          <span className="leading-tight">
            <span className="block font-display text-[0.95rem]">Strong Fitness</span>
            <span className="block text-xs text-subtle">Admin</span>
          </span>
        </Link>
        <nav aria-label="Admin" className="flex-1 overflow-y-auto">
          {links}
        </nav>
        {userBox}
      </aside>

      {/* Phone / portrait tablet top bar */}
      <header className="sticky top-0 z-40 border-b border-line bg-ink/95 backdrop-blur lg:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Link href="/admin" className="flex items-center gap-2">
            <Image src={images.logo} alt="" width={32} height={32} className="rounded-full" />
            <span className="font-display text-sm">Admin</span>
          </Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="admin-menu"
            className="btn btn-secondary !min-h-10 !px-3 text-sm"
          >
            {open ? "Close" : "Menu"}
          </button>
        </div>
        {open && (
          <div id="admin-menu" className="max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-t border-line bg-ink-2 p-4">
            <nav aria-label="Admin">{links}</nav>
            <div className="mt-4">{userBox}</div>
          </div>
        )}
      </header>

      <main id="main" className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {children}
      </main>
    </div>
  );
}

