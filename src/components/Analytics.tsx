"use client";

import Script from "next/script";
import { useEffect, useState } from "react";

/**
 * Google Analytics 4, loaded only after the visitor allows it.
 *
 * - Does nothing at all unless NEXT_PUBLIC_GA_ID (e.g. "G-XXXXXXX") is set in Vercel.
 * - Consent Mode v2 defaults: everything denied; analytics_storage granted on "Allow".
 * - Ad storage, ad personalisation and user data are never granted (no ads on this site).
 * - Tracks the actions that matter to the gym as GA4 events:
 *   whatsapp_click, phone_click, email_click, directions_click, generate_lead (enquiry form).
 */
const GA_ID = process.env.NEXT_PUBLIC_GA_ID;
const KEY = "sfc-consent";
type Choice = "granted" | "denied";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export const OPEN_CONSENT_EVENT = "sfc:open-consent";

export function Analytics() {
  const [choice, setChoice] = useState<Choice | null | undefined>(undefined);

  // Read the saved choice once on the client (undefined = not read yet, null = never asked)
  useEffect(() => {
    if (!GA_ID) return;
    const saved = localStorage.getItem(KEY) as Choice | null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of browser storage
    setChoice(saved);
    const reopen = () => setChoice(null);
    window.addEventListener(OPEN_CONSENT_EVENT, reopen);
    return () => window.removeEventListener(OPEN_CONSENT_EVENT, reopen);
  }, []);

  // Delegated click tracking for contact actions
  useEffect(() => {
    if (choice !== "granted") return;
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || !window.gtag) return;
      const href = a.getAttribute("href") ?? "";
      const where = { link_url: href.split("?")[0], page_path: location.pathname };
      if (href.includes("wa.me/")) window.gtag("event", "whatsapp_click", where);
      else if (href.startsWith("tel:")) window.gtag("event", "phone_click", where);
      else if (href.startsWith("mailto:")) window.gtag("event", "email_click", where);
      else if (href.includes("google.com/maps")) window.gtag("event", "directions_click", where);
    };
    const onSubmit = (e: SubmitEvent) => {
      if ((e.target as HTMLFormElement | null)?.dataset.track === "enquiry") window.gtag?.("event", "generate_lead", { form: "enquiry", page_path: location.pathname });
    };
    document.addEventListener("click", onClick, { capture: true });
    document.addEventListener("submit", onSubmit, { capture: true });
    return () => {
      document.removeEventListener("click", onClick, { capture: true });
      document.removeEventListener("submit", onSubmit, { capture: true });
    };
  }, [choice]);

  if (!GA_ID) return null;

  const decide = (c: Choice) => {
    localStorage.setItem(KEY, c);
    window.gtag?.("consent", "update", { analytics_storage: c });
    setChoice(c);
  };

  return (
    <>
      {choice === "granted" && (
        <>
          <Script id="ga-consent" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;
gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'granted'});
gtag('js',new Date());gtag('config','${GA_ID}');`}
          </Script>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
        </>
      )}

      {choice === null && (
        <div
          role="region"
          aria-label="Cookie choice"
          className="fixed inset-x-3 bottom-3 z-[55] mx-auto max-w-xl rounded-xl border border-white/15 bg-[#111] p-4 shadow-pop sm:inset-x-6 sm:bottom-6 sm:p-5"
        >
          <p className="text-[0.95rem]">
            Can we use Google Analytics to see which pages are useful? It sets cookies but no ads, and you can change this any time.{" "}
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
      )}
    </>
  );
}

/** Footer link that reopens the cookie choice. Renders nothing when analytics is off. */
export function CookieSettingsButton() {
  if (!GA_ID) return null;
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_CONSENT_EVENT))} className="hover:text-paper">
      Cookie settings
    </button>
  );
}
