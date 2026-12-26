"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { checkInMember, type ScanResult } from "@/app/admin/_actions/attendance";
import { inputCls } from "./styles";

/** Front-desk check-in: camera scan of the member card, or typing the Member ID / mobile number. */
export function CheckInScanner() {
  const [on, setOn] = useState(false);
  const [camError, setCamError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const last = useRef({ text: "", at: 0 });
  const working = useRef(false);

  const submit = useCallback(async (text: string) => {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    try {
      const r = await checkInMember(text);
      setResult(r);
      navigator.vibrate?.(r.error ? [80, 60, 80] : 80);
    } catch {
      setResult({ error: "No connection. Check the internet and try again." });
    } finally {
      working.current = false;
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (!on) return;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    (async () => {
      try {
        const { default: jsQR } = await import("jsqr");
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } }, audio: false });
        const v = video.current;
        if (stopped || !v) return stream.getTracks().forEach((t) => t.stop());
        v.srcObject = stream;
        await v.play();
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
        const tick = () => {
          if (stopped) return;
          if (v.videoWidth && !working.current) {
            const scale = Math.min(1, 640 / v.videoWidth);
            canvas.width = v.videoWidth * scale;
            canvas.height = v.videoHeight * scale;
            ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
            const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const text = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" })?.data;
            // The same card held in front of the camera counts once
            if (text && (text !== last.current.text || Date.now() - last.current.at > 8000)) submit(text);
            if (text) last.current = { text, at: Date.now() };
          }
          timer = setTimeout(tick, 200);
        };
        tick();
      } catch (e) {
        if (stopped) return;
        setCamError((e as Error).name === "NotAllowedError" ? "Camera permission is blocked. Allow it in the browser settings, or type the Member ID." : "The camera could not start. Type the Member ID instead.");
        setOn(false);
      }
    })();
    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [on, submit]);

  const m = result?.member;
  const good = m && (m.status === "active" || m.status === "expiring");

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="space-y-4">
        {on ? (
          <div className="relative overflow-hidden rounded-xl bg-black">
            <video ref={video} playsInline muted className="aspect-square w-full object-cover" />
            <span aria-hidden className="absolute inset-[18%] rounded-2xl border-2 border-brand" />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setCamError("");
              setOn(true);
            }}
            className="btn btn-primary w-full"
          >
            Scan member card
          </button>
        )}
        {on && (
          <button type="button" onClick={() => setOn(false)} className="btn btn-secondary w-full">
            Stop camera
          </button>
        )}
        {camError && (
          <p role="alert" className="text-sm text-amber-300">
            {camError}
          </p>
        )}
        <form
          method="post"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            submit(String(new FormData(form).get("who") ?? "")).then(() => form.reset());
          }}
          className="flex items-end gap-2"
        >
          <label className="min-w-0 flex-1">
            <span className="text-sm font-medium text-muted">Member ID or mobile number</span>
            <input name="who" required autoComplete="off" placeholder="12 or SFC-0012" className={inputCls} />
          </label>
          <button type="submit" disabled={busy} className="btn btn-secondary disabled:opacity-60">
            Check in
          </button>
        </form>
      </div>

      <div aria-live="polite" className="min-h-40">
        {busy && !result && <p className="text-muted">Checking…</p>}
        {!busy && !result && <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-subtle">The member&apos;s name and plan show here after a scan. Scanning again after 20 minutes marks them as left.</p>}
        {result?.error && <p className="rounded-xl bg-red-500/15 p-5 font-semibold text-red-300">{result.error}</p>}
        {m && (
          <div className={`rounded-xl border p-5 ${good ? "border-emerald-500/40 bg-emerald-500/10" : "border-red-400/50 bg-red-500/15"}`}>
            <div className="flex items-center gap-4">
              <span className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-card-2 font-display text-2xl text-brand">
                {m.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element -- stored data URL
                  <img src={m.photo} alt="" className="h-full w-full object-cover" />
                ) : (
                  m.name.slice(0, 1).toUpperCase()
                )}
              </span>
              <div className="min-w-0">
                <Link href={`/admin/members/${m.id}`} className="font-display text-xl hover:text-brand">
                  {m.name}
                </Link>
                <p className="text-sm text-muted">{m.code}</p>
              </div>
            </div>
            <p className="mt-4 text-lg font-semibold first-letter:uppercase">{m.text}</p>
            <p className={good ? "text-emerald-300" : "font-semibold text-red-300"}>
              {m.plan}
              {!good && ". Please collect the renewal."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
