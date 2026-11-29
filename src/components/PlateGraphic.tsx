import Image from "next/image";
import { images } from "@/data/gym";

/**
 * Hero artwork drawn in code: a bumper plate seen face-on, with the gym's
 * own logo at the hub and the club name slowly turning around the rim.
 * The rotation stops when the visitor has "reduce motion" switched on.
 */
export function PlateGraphic() {
  const holes = [0, 120, 240];
  return (
    <div className="relative aspect-square w-full">
      {/* glow */}
      <div className="absolute inset-[12%] rounded-full bg-brand/25 blur-3xl" aria-hidden />

      <svg viewBox="0 0 400 400" className="relative h-full w-full" aria-hidden>
        <defs>
          <radialGradient id="plateFace" cx="50%" cy="40%" r="60%">
            <stop offset="0" stopColor="#262626" />
            <stop offset="1" stopColor="#121212" />
          </radialGradient>
          <path id="rimText" d="M200,200 m-158,0 a158,158 0 1,1 316,0 a158,158 0 1,1 -316,0" />
        </defs>

        {/* outer bumper */}
        <circle cx="200" cy="200" r="196" fill="url(#plateFace)" stroke="#2c2c2c" strokeWidth="2" />
        <circle cx="200" cy="200" r="178" fill="none" stroke="#ffc72c" strokeOpacity="0.9" strokeWidth="3" />

        {/* rotating rim lettering */}
        <g className="animate-spin-slow origin-center [transform-box:fill-box]">
          <text fill="#f5f5f4" fillOpacity="0.6" fontSize="15" fontWeight="700" letterSpacing="6.5" style={{ fontFamily: "var(--font-head)" }}>
            <textPath href="#rimText">STRONG FITNESS CLUB • DINDIGUL • UNISEX GYM • OPEN 7 DAYS •</textPath>
          </text>
        </g>

        {/* grip holes */}
        {holes.map((deg) => (
          <g key={deg} transform={`rotate(${deg} 200 200)`}>
            <rect x="182" y="58" width="36" height="22" rx="11" fill="#0a0a0a" stroke="#2c2c2c" />
          </g>
        ))}

        {/* inner yellow ring */}
        <circle cx="200" cy="200" r="118" fill="#ffc72c" />
        <circle cx="200" cy="200" r="104" fill="#0a0a0a" />
        <text x="200" y="104" textAnchor="middle" fill="#0a0a0a" fontSize="11" fontWeight="800" letterSpacing="3" style={{ fontFamily: "var(--font-head)" }}>
          25 KG
        </text>
      </svg>

      {/* logo hub */}
      <div className="absolute top-1/2 left-1/2 w-[50%] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full">
        <Image src={images.logo} alt="Strong Fitness Club logo" width={420} height={420} priority sizes="(min-width: 1024px) 240px, 50vw" className="h-auto w-full" />
      </div>
    </div>
  );
}
