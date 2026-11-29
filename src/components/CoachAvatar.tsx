import Image from "next/image";

export type AvatarLook = {
  skin: string;
  hair: string;
  shirt: string;
  style: "short" | "buzz" | "ponytail" | "curly";
  beard?: boolean;
};

/**
 * Coach portrait. Shows the real photo when one is supplied (public/images/coaches),
 * otherwise a flat illustrated person drawn in code, in the gym's colours.
 */
export function CoachAvatar({ id, look, photo, name }: { id: string; look: AvatarLook; photo?: string; name: string }) {
  if (photo) {
    return <Image src={photo} alt={name} width={224} height={224} className="h-full w-full rounded-full object-cover" />;
  }
  const clip = `coach-clip-${id}`;
  const shade = "rgba(0,0,0,0.18)";
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full" role="img" aria-label={`Illustration of the ${name}`}>
      <defs>
        <clipPath id={clip}>
          <circle cx="50" cy="50" r="42" />
        </clipPath>
      </defs>
      <circle cx="50" cy="50" r="42" fill="#1f1f1f" />
      <g clipPath={`url(#${clip})`}>
        <g transform="translate(-7 -1) scale(1.14)">
        {/* ponytail sits behind the head */}
        {look.style === "ponytail" && <ellipse cx="65" cy="50" rx="6" ry="13" fill={look.hair} transform="rotate(18 65 50)" />}

        {/* shoulders + gym tee */}
        <path d="M14 102 C14 80 30 70 50 70 C70 70 86 80 86 102 Z" fill={look.shirt} />
        <path d="M30 76 C34 86 34 94 33 102" stroke={shade} strokeWidth="1.5" fill="none" />
        <path d="M70 76 C66 86 66 94 67 102" stroke={shade} strokeWidth="1.5" fill="none" />

        {/* neck */}
        <rect x="43" y="55" width="14" height="17" rx="5" fill={look.skin} />
        <path d="M43 63 C47 66 53 66 57 63 L57 58 L43 58 Z" fill={shade} />
        {/* collar */}
        <path d="M41 70.5 C44 76 56 76 59 70.5" stroke={shade} strokeWidth="2" fill="none" />

        {/* ears + head */}
        <circle cx="36.5" cy="45" r="3.4" fill={look.skin} />
        <circle cx="63.5" cy="45" r="3.4" fill={look.skin} />
        <ellipse cx="50" cy="43" rx="13.5" ry="15.5" fill={look.skin} />

        {/* hair */}
        {look.style === "short" && (
          <path d="M36.2 42 C34.5 27 43 22.5 51 22.5 C60.5 22.5 66.5 28.5 63.8 42 C62 34.5 57 32 50.5 32 C44 32 38.5 35 36.2 42 Z" fill={look.hair} />
        )}
        {look.style === "buzz" && (
          <path d="M36.8 40 C36.5 30 42.5 26.5 50 26.5 C57.5 26.5 63.5 30 63.2 40 C60.5 34 56 32.5 50 32.5 C44 32.5 39.5 34 36.8 40 Z" fill={look.hair} />
        )}
        {look.style === "ponytail" && (
          <>
            <path d="M36 44 C34 28 42 22 50.5 22 C60 22 66.5 28 64 44 C62 36 58 31.5 51 31 C45 31 39 35 36 44 Z" fill={look.hair} />
            <rect x="60" y="34" width="6" height="4" rx="2" fill="#ffc72c" transform="rotate(30 63 36)" />
          </>
        )}
        {look.style === "curly" && (
          <g fill={look.hair}>
            {[
              [39, 35, 5.5],
              [45, 29, 6],
              [52, 27.5, 6.5],
              [59, 30.5, 6],
              [62.5, 37, 5],
              [37, 41, 4],
            ].map(([cx, cy, r]) => (
              <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />
            ))}
          </g>
        )}

        {/* beard */}
        {look.beard && (
          <path d="M37 45 C38 57 44.5 61.5 50 61.5 C55.5 61.5 62 57 63 45 C60.5 51.5 56 54 50 54 C44 54 39.5 51.5 37 45 Z" fill={look.hair} />
        )}

        {/* small logo mark on the tee */}
        <rect x="56" y="82" width="9" height="5" rx="1.2" fill="rgba(0,0,0,0.28)" />
        </g>
      </g>
    </svg>
  );
}
