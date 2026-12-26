"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Cookie choice and click tracking. Tag Manager itself is loaded in <head> by GtmHead.tsx
 * with all storage denied; this component asks the visitor and sends the answer.
 *
 * - Ad storage, ad personalisation and user data are never granted (no ads on this site).
 * - Pushes the actions that matter to the gym to the dataLayer (use them as Custom Event triggers):
 *   whatsapp_click, phone_click, email_click, directions_click, generate_lead (enquiry form).
 */
const PRIVATE_PAGE = /^\/(admin|card|receipt)(\/|$)/;
const KEY = "sfc-consent";
type Choice = "granted" | "denied";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export function Analytics() {
  const isPrivate = PRIVATE_PAGE.test(usePathname() ?? "");

  // Delegated click tracking for contact actions
  useEffect(() => {
    if (isPrivate) return;
    const track = (event: string, data: object) => window.dataLayer?.push({ event, ...data });
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a) return;
      const href = a.getAttribute("href") ?? "";
      const where = { link_url: href.split("?")[0], page_path: location.pathname };
      if (href.includes("wa.me/")) track("whatsapp_click", where);
      else if (href.startsWith("tel:")) track("phone_click", where);
      else if (href.startsWith("mailto:")) track("email_click", where);
      else if (href.includes("google.com/maps")) track("directions_click", where);
    };
    const onSubmit = (e: SubmitEvent) => {
      if ((e.target as HTMLFormElement | null)?.dataset.track === "enquiry") track("generate_lead", { form: "enquiry", page_path: location.pathname });
    };
    document.addEventListener("click", onClick, { capture: true });
    document.addEventListener("submit", onSubmit, { capture: true });
    return () => {
      document.removeEventListener("click", onClick, { capture: true });
      document.removeEventListener("submit", onSubmit, { capture: true });
    };
  }, [isPrivate]);

  return null;
}

/**
 * Cookie notice. It is part of the page HTML so it paints with everything else, and is
 * shown only while <html data-consent="ask">, which GtmHead sets before the first paint.
 */
export function CookieNotice() {
  const decide = (c: Choice) => {
    try {
      localStorage.setItem(KEY, c);
    } catch {
      // Storage blocked: the choice still applies to this page view
    }
    window.gtag?.("consent", "update", { analytics_storage: c });
    document.documentElement.dataset.consent = c;
  };

  return (
    <div
      role="region"
      aria-label="Cookie choice"
      className="cookie-notice fixed inset-x-3 bottom-3 z-[55] mx-auto max-w-xl rounded-xl border border-white/15 bg-[#111] p-4 shadow-pop sm:inset-x-6 sm:bottom-6 sm:p-5"
    >
      <p className="text-[0.95rem]">
        Can we use Google Analytics cookies to see which pages are useful? No ads, and you can change this any time.{" "}
        <a href="/privacy" className="link">
          Privacy policy
        </a>
      </p>
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={() => decide("granted")} className="btn btn-primary !min-h-11 flex-1">
          Allow
        </button>
        <button type="button" onClick={() => decide("denied")} className="btn btn-secondary !min-h-11 flex-1">
          Decline
        </button>
      </div>
    </div>
  );
}

/** Footer link that reopens the cookie choice. */
export function CookieSettingsButton() {
  return (
    <button type="button" onClick={() => { document.documentElement.dataset.consent = "ask"; }} className="hover:text-paper">
      Cookie settings
    </button>
  );
}
