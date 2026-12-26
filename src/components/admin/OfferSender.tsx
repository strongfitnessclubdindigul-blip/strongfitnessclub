"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { sendOfferBatch } from "@/app/admin/_actions/outreach";

/** Sends an offer ten messages at a time and shows how many are left. */
export function OfferSender({ offerId, waiting }: { offerId: number; waiting: number }) {
  const [left, setLeft] = useState<number | null>(null);
  const [error, setError] = useState("");
  const running = useRef(false);
  const router = useRouter();
  async function run() {
    if (running.current) return;
    running.current = true;
    setError("");
    setLeft(waiting);
    try {
      let r = await sendOfferBatch(offerId, true);
      while (r.left > 0) {
        setLeft(r.left);
        r = await sendOfferBatch(offerId);
      }
    } catch {
      setError("Stopped because the connection dropped. Tap again to continue; nobody gets it twice.");
    }
    running.current = false;
    setLeft(null);
    router.refresh();
  }
  return (
    <div>
      <button type="button" onClick={run} disabled={left !== null} className="btn btn-primary !min-h-10 !px-4 text-sm disabled:opacity-60">
        {left !== null ? `Sending… ${left} left` : `Send now (${waiting})`}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}
