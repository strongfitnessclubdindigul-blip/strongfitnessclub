import { FadeUp } from "./motion/Reveal";

/** Short, readable section header: pill label, one headline, one supporting line. */
export function SectionHeading({
  eyebrow,
  title,
  text,
  center = false,
}: {
  eyebrow: string;
  title: React.ReactNode;
  text?: string;
  center?: boolean;
}) {
  return (
    <FadeUp className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      <p className={`eyebrow inline-flex items-center gap-2 text-brand`}>
        <span className="h-1.5 w-1.5 rounded-full bg-brand" />
        {eyebrow}
      </p>
      <h2 className="mt-4 font-display text-[2.25rem] sm:text-5xl">{title}</h2>
      {text && <p className="mt-5 text-lg text-muted">{text}</p>}
    </FadeUp>
  );
}
