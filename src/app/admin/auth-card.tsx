import Image from "next/image";
import { images } from "@/data/gym";

/** Centered card used by the sign-in and first-time setup screens. */
export function AuthCard({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <main id="main" className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center gap-3">
          <Image src={images.logo} alt="" width={48} height={48} className="rounded-full" />
          <div>
            <p className="font-display text-lg">Strong Fitness Club</p>
            <p className="text-sm text-subtle">Admin</p>
          </div>
        </div>
        <div className="rounded-2xl border border-line bg-card p-6 sm:p-8">
          <h1 className="font-display text-2xl">{title}</h1>
          <p className="mt-1 mb-6 text-muted">{subtitle}</p>
          {children}
        </div>
      </div>
    </main>
  );
}
