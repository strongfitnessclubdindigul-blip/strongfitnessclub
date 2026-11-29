"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { gym, images, navLinks } from "@/data/gym";
import { calcsByCategory } from "@/data/calculators";
import { Icon } from "./Icon";

/** Desktop mega-menu listing every calculator, grouped by category. */
function CalculatorsMenu({ onNavigate }: { onNavigate: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 6 }}
      transition={{ duration: 0.15 }}
      className="absolute top-full left-1/2 mt-3 w-[min(92vw,960px)] -translate-x-1/2 rounded-2xl border border-white/10 bg-[#111] p-6 shadow-pop"
    >
      <div className="grid grid-cols-4 gap-6">
        {calcsByCategory.map((g) => (
          <div key={g.category}>
            <p className="eyebrow text-subtle">{g.category}</p>
            <ul className="mt-3 space-y-1">
              {g.items.map((c) => (
                <li key={c.slug}>
                  <Link
                    href={`/calculators/${c.slug}`}
                    onClick={onNavigate}
                    className="group flex items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-white/5"
                  >
                    <span className="grid h-8 w-8 shrink-0 place-items-center text-muted transition-colors group-hover:text-brand">
                      <Icon name={c.icon} className="h-4 w-4" />
                    </span>
                    <span className="text-[0.92rem] font-medium">
                      {c.title}
                      {c.popular && <span className="sr-only"> (popular)</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mt-5 flex items-center justify-between border-t border-line pt-4">
        <p className="text-sm text-subtle">All calculators use kg, cm and Indian standards.</p>
        <Link href="/calculators" onClick={onNavigate} className="inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline">
          See all calculators <Icon name="arrow" className="h-4 w-4" />
        </Link>
      </div>
    </motion.div>
  );
}

export function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [mobileCalc, setMobileCalc] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const menuRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.documentElement.style.overflow = open ? "hidden" : "";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  // Close the calculators menu on Escape or outside click
  useEffect(() => {
    if (!calcOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setCalcOpen(false);
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setCalcOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onClick);
    };
  }, [calcOpen]);

  const hoverOpenedAt = useRef(0);
  const openMenu = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    if (!calcOpen) hoverOpenedAt.current = Date.now();
    setCalcOpen(true);
  };
  // A click right after hover-open must not immediately close the menu again
  const toggleMenu = () => setCalcOpen((v) => (Date.now() - hoverOpenedAt.current < 600 ? true : !v));
  const closeMenuSoon = () => {
    closeTimer.current = setTimeout(() => setCalcOpen(false), 150);
  };
  const onCalcPage = pathname?.startsWith("/calculators");

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 border-b transition-colors duration-200 ${
        scrolled || open || calcOpen ? "border-line bg-ink/95 backdrop-blur" : "border-transparent bg-ink"
      }`}
    >
      <nav
        aria-label="Main"
        className="container-x flex h-[4.25rem] items-center justify-between"
      >
        <Link href="/" aria-label={`${gym.name}, home`} className="flex items-center gap-2.5" onClick={() => setOpen(false)}>
          <Image src={images.logo} alt="" width={40} height={40} className="rounded-full" />
          <span className="leading-tight">
            <span className="block font-display text-[0.95rem]">Strong Fitness Club</span>
            <span className="block text-xs text-subtle">Dindigul</span>
          </span>
        </Link>

        <ul className="hidden items-center gap-0.5 lg:flex">
          {navLinks.slice(0, 3).map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={!l.href.includes("#") && pathname?.startsWith(l.href) ? "page" : undefined}
                className="rounded-md px-3 py-2 text-[0.95rem] text-muted transition-colors hover:text-paper aria-[current=page]:text-paper aria-[current=page]:underline aria-[current=page]:decoration-brand aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-8"
              >
                {l.label}
              </Link>
            </li>
          ))}
          <li ref={menuRef} className="relative" onMouseEnter={openMenu} onMouseLeave={closeMenuSoon}>
            <button
              type="button"
              aria-expanded={calcOpen}
              aria-haspopup="true"
              onClick={toggleMenu}
              className={`flex items-center gap-1.5 rounded-md px-3 py-2 text-[0.95rem] transition hover:bg-white/5 hover:text-paper ${
                calcOpen || onCalcPage ? "text-paper" : "text-muted"
              }`}
            >
              Calculators
              <svg viewBox="0 0 24 24" className={`h-4 w-4 transition-transform ${calcOpen ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
            <AnimatePresence>{calcOpen && <CalculatorsMenu onNavigate={() => setCalcOpen(false)} />}</AnimatePresence>
          </li>
          {navLinks.slice(3).map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={!l.href.includes("#") && pathname?.startsWith(l.href) ? "page" : undefined}
                className="rounded-md px-3 py-2 text-[0.95rem] text-muted transition-colors hover:text-paper aria-[current=page]:text-paper aria-[current=page]:underline aria-[current=page]:decoration-brand aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-8"
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2">
          <Link href="/#pricing" className="btn btn-primary hidden !min-h-10 !px-4 !py-2 text-[0.95rem] sm:inline-flex">
            Join now
          </Link>
          <button
            type="button"
            className="-mr-2 grid h-11 w-11 place-items-center rounded-md text-paper hover:bg-white/5 lg:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((v) => !v)}
          >
            <span className="relative block h-3 w-5">
              <span className={`absolute left-0 h-0.5 w-5 rounded bg-current transition-all duration-300 ${open ? "top-1.5 rotate-45" : "top-0"}`} />
              <span className={`absolute left-0 h-0.5 w-5 rounded bg-current transition-all duration-300 ${open ? "top-1.5 -rotate-45" : "top-3"}`} />
            </span>
          </button>
        </div>
      </nav>

      {open && (
        <div id="mobile-menu" className="max-h-[calc(100dvh-4.25rem)] overflow-y-auto border-t border-line bg-ink lg:hidden"><div className="container-x py-3">
          <ul>
            {navLinks.map((l) => (
              <li key={l.href}>
                <Link href={l.href} onClick={() => setOpen(false)} className="flex items-center justify-between border-b border-line py-4 text-lg">
                  {l.label}
                  <Icon name="arrow" className="h-5 w-5 text-subtle" />
                </Link>
              </li>
            ))}
            <li>
              <button
                type="button"
                aria-expanded={mobileCalc}
                onClick={() => setMobileCalc((v) => !v)}
                className="flex w-full items-center justify-between border-b border-line py-4 text-lg"
              >
                Calculators
                <svg viewBox="0 0 24 24" className={`h-5 w-5 text-subtle transition-transform ${mobileCalc ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
              {mobileCalc && (
                <div className="space-y-4 py-4">
                  {calcsByCategory.map((g) => (
                    <div key={g.category}>
                      <p className="eyebrow text-subtle">{g.category}</p>
                      <ul className="mt-2 grid grid-cols-2 gap-1.5">
                        {g.items.map((c) => (
                          <li key={c.slug}>
                            <Link
                              href={`/calculators/${c.slug}`}
                              onClick={() => setOpen(false)}
                              className="flex min-h-11 items-center gap-2 rounded-md bg-white/[0.04] px-3 py-2 text-sm"
                            >
                              <Icon name={c.icon} className="h-4 w-4 shrink-0 text-brand" />
                              {c.title}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                  <Link href="/calculators" onClick={() => setOpen(false)} className="inline-flex items-center gap-2 text-sm font-semibold text-brand">
                    See all calculators <Icon name="arrow" className="h-4 w-4" />
                  </Link>
                </div>
              )}
            </li>
          </ul>
          <Link href="/#pricing" onClick={() => setOpen(false)} className="btn btn-primary mt-2 w-full">
            Join now
          </Link>
          <p className="mt-3 text-center text-sm text-subtle">
            Open daily · {gym.hours.open} – {gym.hours.close}
          </p>
        </div></div>
      )}
    </header>
  );
}
