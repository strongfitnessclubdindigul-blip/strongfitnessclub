import type { Metadata } from "next";

// The admin area is private: never indexed, never shown in search.
export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Admin" },
  robots: { index: false, follow: false, nocache: true },
};

// Admin pages read the login cookie and live data on every request.
export const instant = false;

export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return <div className="min-h-dvh bg-ink">{children}</div>;
}
