import type { SVGProps } from "react";

/**
 * Custom fitness icon set, drawn for Strong Fitness Club.
 * 24×24 grid, 1.75 stroke, round caps – consistent weight across the site.
 */
const paths: Record<string, React.ReactNode> = {
  // ── Training ───────────────────────────────────────
  dumbbell: <path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11" />,
  barbell: <path d="M2 12h20M5 8.5v7M8 6.5v11M16 6.5v11M19 8.5v7" />,
  kettlebell: (
    <>
      <path d="M9 9.5V8a3 3 0 0 1 6 0v1.5" />
      <circle cx="12" cy="15" r="6" />
      <path d="M10 15h4" />
    </>
  ),
  flame: <path d="M12 3c.8 3.2 5 5.2 5 10.2a5 5 0 0 1-10 0c0-2.2 1-3.6 2.1-4.6.1 2 1 3.1 2.1 3.1 0-3.1-.9-5.4.8-8.7Z" />,
  muscle: (
    <path d="M5 16.5c-.6-3.8 1.4-7.4 4.8-7.9.6-2.4 2.6-3.9 5-3.4l-.6 3.1c2.7.2 4.8 2.5 4.8 5.6 0 3.5-3 5.6-7.6 5.6H8.8C6.9 19.5 5.3 18.4 5 16.5Z" />
  ),
  rope: (
    <>
      <path d="M3 9c2.5 0 2.5 3 5 3s2.5-3 5-3 2.5 3 5 3 2.5-1.5 3-3" />
      <path d="M3 15c2.5 0 2.5 3 5 3s2.5-3 5-3 2.5 3 5 3 2.5-1.5 3-3" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" />
    </>
  ),
  bike: (
    <>
      <circle cx="6" cy="16" r="3.5" />
      <circle cx="18" cy="16" r="3.5" />
      <path d="M6 16 10 8h5l3 8M10 8 13 16h-3M9 5h3" />
    </>
  ),
  bolt: <path d="M13 2.5 4.5 13.5H11L10 21.5l8.5-11H12Z" />,
  stopwatch: (
    <>
      <circle cx="12" cy="14" r="7" />
      <path d="M12 14v-3.5M10 2.5h4M12 2.5V7M18.5 7.5l1.2-1.2" />
    </>
  ),
  trophy: (
    <>
      <path d="M8 4h8v5a4 4 0 0 1-8 0Z" />
      <path d="M8 5.5H5.5A2.5 2.5 0 0 0 8 10M16 5.5h2.5A2.5 2.5 0 0 1 16 10M12 13v4M8.5 20.5h7M10 17h4" />
    </>
  ),
  female: (
    <>
      <circle cx="12" cy="8.5" r="5" />
      <path d="M12 13.5v8M9 18h6" />
    </>
  ),
  sprout: (
    <>
      <path d="M12 21v-8" />
      <path d="M12 13c0-4-2.8-6.5-7-6.5 0 4 2.8 6.5 7 6.5Z" />
      <path d="M12 11c0-3.2 2.2-5.5 6.5-5.5 0 3.2-2.2 5.5-6.5 5.5Z" />
    </>
  ),

  // ── Membership benefits ────────────────────────────
  apple: (
    <>
      <path d="M12 7.5c-1.2-1.6-3.2-2.3-5-1.4-3 1.6-3 6.6-.4 11 1.8 3 3.4 3.5 5.4 2.5 2 1 3.6.5 5.4-2.5 2.6-4.4 2.6-9.4-.4-11-1.8-.9-3.8-.2-5 1.4Z" />
      <path d="M12 7.5c0-2 1-3.5 3-4" />
    </>
  ),
  clipboard: (
    <>
      <rect x="5" y="4" width="14" height="17" rx="2.5" />
      <path d="M9 4h6v3H9zM9 12h6M9 16h4" />
    </>
  ),
  scale: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
      <path d="M8 10a4 4 0 0 1 8 0M12 10l1.6-2.2" />
    </>
  ),
  whatsapp: (
    <path
      d="M20.5 3.5A11 11 0 0 0 3.2 16.8L2 22l5.3-1.2A11 11 0 1 0 20.5 3.5Zm-8.4 16.9a9.1 9.1 0 0 1-4.6-1.3l-.3-.2-3.2.8.9-3.1-.2-.3a9.1 9.1 0 1 1 7.4 4.1Zm5-6.8c-.3-.1-1.6-.8-1.9-.9-.3-.1-.4-.1-.6.1l-.9 1.1c-.2.2-.3.2-.6.1a7.5 7.5 0 0 1-3.7-3.2c-.3-.5.3-.5.8-1.6.1-.2 0-.3 0-.5l-.8-2c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.3.8 3.2.7.5-.1 1.6-.7 1.8-1.3.2-.6.2-1.2.2-1.3-.1-.1-.3-.2-.6-.3Z"
      fill="currentColor"
      stroke="none"
    />
  ),

  // ── UI ──────────────────────────────────────────────
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  map: (
    <>
      <path d="M12 21.5s-7-6.1-7-11.7a7 7 0 0 1 14 0c0 5.6-7 11.7-7 11.7Z" />
      <circle cx="12" cy="9.8" r="2.5" />
    </>
  ),
  phone: (
    <path d="M21.5 16.6v2.9a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 1.6 3.7a2 2 0 0 1 2-2.2h2.9a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L7.5 9.2a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.9 2Z" />
  ),
  mail: (
    <>
      <rect x="2.5" y="4.5" width="19" height="15" rx="2.5" />
      <path d="m3 6.5 9 6.5 9-6.5" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M16 14.2a5 5 0 0 1 5.5 4.8" />
    </>
  ),
  shield: <path d="M12 3 4.5 6v5.5c0 4.7 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.8 7.5-9.5V6Z" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  instagram: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" />
    </>
  ),
  facebook: <path d="M15 3h-2.5A4.5 4.5 0 0 0 8 7.5V10H5v4h3v7h4v-7h3l1-4h-4V7.5a.5.5 0 0 1 .5-.5H15Z" />,
  youtube: (
    <>
      <path d="M22 8.5a3 3 0 0 0-2.1-2.1C18 6 12 6 12 6s-6 0-7.9.4A3 3 0 0 0 2 8.5 31 31 0 0 0 2 12a31 31 0 0 0 .1 3.5 3 3 0 0 0 2 2.1C6 18 12 18 12 18s6 0 7.9-.4a3 3 0 0 0 2.1-2.1A31 31 0 0 0 22 12a31 31 0 0 0 0-3.5Z" />
      <path d="m10 15 5-3-5-3Z" fill="currentColor" />
    </>
  ),
};

export function Icon({ name, className = "h-6 w-6", ...rest }: { name: string } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...rest}
    >
      {paths[name] ?? paths.dumbbell}
    </svg>
  );
}
