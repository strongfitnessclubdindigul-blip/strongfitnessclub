"use client";

import { useEffect, useRef, useState } from "react";
import { deskQr } from "@/app/admin/_actions/attendance";

/** Front-desk screen: a QR that changes by itself, for members and staff to scan with their own phone. */
export function DeskQr() {
  const [svg, setSvg] = useState("");
  const [error, setError] = useState("");
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let stopped = false;
    let lock: { release: () => Promise<void> } | undefined;
    const load = async () => {
      try {
        const r = await deskQr();
        if (stopped) return;
        if ("svg" in r) {
          setSvg(r.svg);
          setError("");
        } else {
          setSvg("");
          setError(r.error);
        }
      } catch {
        if (!stopped) setError("No connection. Trying again…");
      }
    };
    const wake = async () => {
      if (document.visibilityState !== "visible") return;
      load();
      // Keep the tablet screen on while the QR is showing
      lock = await (navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<typeof lock> } }).wakeLock?.request("screen").catch(() => undefined);
    };
    wake();
    const t = setInterval(load, 45_000);
    document.addEventListener("visibilitychange", wake);
    return () => {
      stopped = true;
      clearInterval(t);
      document.removeEventListener("visibilitychange", wake);
      lock?.release().catch(() => {});
    };
  }, []);

  return (
    <div ref={box} className="flex flex-col items-center justify-center gap-6 rounded-2xl bg-ink p-6 text-center">
      <p className="font-display text-3xl sm:text-4xl">Scan to check in</p>
      {svg && <div role="img" aria-label="Check-in QR code" className="w-full max-w-[min(24rem,60vh)] rounded-2xl bg-white p-4 [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />}
      {error && (
        <p role="alert" className="text-red-300">
          {error}
        </p>
      )}
      <p className="max-w-md text-muted">Open your phone camera, point it at the code and tap the link. Scan again when you leave.</p>
      <button type="button" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : box.current?.requestFullscreen?.())} className="btn btn-secondary">
        Full screen on / off
      </button>
    </div>
  );
}
