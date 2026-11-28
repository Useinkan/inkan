/**
 * The INKAN mark: 印 cut in white (hakubun) into a vermilion stone.
 * Strokes are drawn by hand as square-ended bars so it renders the same everywhere,
 * with no font. The stone's edge is slightly uneven, the way a carved seal prints.
 */
export function SealMark({
  size = 40,
  className = "",
  color = "var(--color-shu)",
  ground = "var(--color-paper)",
  title = "INKAN",
}: {
  size?: number;
  className?: string;
  color?: string;
  ground?: string;
  title?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label={title}
      className={className}
    >
      <path
        d="M9 11.5 Q9 8 12.5 8.4 L50 7.6 L88 8.6 Q92 8.8 91.6 12.6 L92.2 50 L91.4 87.8 Q91.2 91.8 87.4 91.6 L50 92.4 L12.2 91.4 Q8.4 91.2 8.6 87.6 L7.8 50 Z"
        fill={color}
      />
      <g fill="none" stroke={ground} strokeWidth="8.5" strokeLinecap="square" strokeLinejoin="miter">
        {/* left: 𠂎 */}
        <path d="M24 21 L42 16.5" />
        <path d="M23 23 V77" />
        <path d="M23 50 H42" />
        <path d="M23 77 L45 74" />
        {/* right: 卩 */}
        <path d="M57 19 H81 V59 H73" />
        <path d="M57 19 V85" />
      </g>
      {/* worn spots in the stone */}
      <circle cx="86" cy="27" r="1.6" fill={ground} opacity="0.55" />
      <circle cx="14" cy="64" r="1.2" fill={ground} opacity="0.5" />
      <circle cx="47" cy="88" r="1" fill={ground} opacity="0.5" />
    </svg>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`font-display font-bold tracking-[0.22em] ${className}`} aria-label="INKAN">
      INKAN
    </span>
  );
}

/**
 * A round grade stamp. `label` is the kanji in the middle (合格 pass, 再試 retake, 見本 specimen).
 */
export function GradeStamp({
  label,
  top,
  bottom,
  size = 112,
  tilt = -8,
  animate = false,
  delay = 0.3,
}: {
  label: string;
  top: string;
  bottom: string;
  size?: number;
  tilt?: number;
  animate?: boolean;
  delay?: number;
}) {
  const id = `arc-${label}-${size}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      aria-label={`${top} ${label} ${bottom}`}
      className={animate ? "pressed" : ""}
      style={{ ["--tilt" as string]: `${tilt}deg`, ["--delay" as string]: `${delay}s`, transform: animate ? undefined : `rotate(${tilt}deg)` }}
    >
      <defs>
        <path id={`${id}-t`} d="M 22 60 A 38 38 0 0 1 98 60" />
        <path id={`${id}-b`} d="M 18 60 A 42 42 0 0 0 102 60" />
        <filter id={`${id}-rough`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" />
          <feDisplacementMap in="SourceGraphic" scale="2.2" />
        </filter>
      </defs>
      <g filter={`url(#${id}-rough)`} fill="var(--color-shu)" stroke="var(--color-shu)" opacity="0.9">
        <circle cx="60" cy="60" r="55" fill="none" strokeWidth="4" />
        <circle cx="60" cy="60" r="48" fill="none" strokeWidth="1.4" />
        <line x1="22" y1="46" x2="98" y2="46" strokeWidth="1.4" />
        <line x1="22" y1="76" x2="98" y2="76" strokeWidth="1.4" />
        <text fontFamily="var(--font-mono)" fontSize="9" letterSpacing="2" stroke="none" textAnchor="middle">
          <textPath href={`#${id}-t`} startOffset="50%">
            {top}
          </textPath>
        </text>
        <text
          x="60"
          y="68.5"
          textAnchor="middle"
          fontFamily="var(--font-display)"
          fontWeight="800"
          fontSize="25"
          stroke="none"
          letterSpacing="1"
        >
          {label}
        </text>
        <text x="60" y="92" textAnchor="middle" fontFamily="var(--font-mono)" fontSize="10" stroke="none" letterSpacing="1">
          {bottom}
        </text>
      </g>
    </svg>
  );
}
