/**
 * Gentle fade + rise when content first scrolls into view (see .reveal in globals.css).
 * Plain CSS: no JavaScript, and content is simply visible in browsers without
 * scroll-driven animations, for crawlers, and with "reduce motion" on.
 */
export function FadeUp({
  children,
  className = "",
  delay = 0,
  as: Tag = "div",
}: {
  children: React.ReactNode;
  className?: string;
  /** Seconds; staggers neighbours that enter together. */
  delay?: number;
  as?: "div" | "li";
}) {
  return (
    <Tag className={`reveal ${className}`} style={delay ? ({ "--reveal-delay": `${Math.round(delay * 400)}px` } as React.CSSProperties) : undefined}>
      {children}
    </Tag>
  );
}
