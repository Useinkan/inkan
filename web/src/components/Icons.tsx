/*
  INKAN icons. One family: 24-unit grid, 1.6 stroke, round caps, with a single tapered "brush" stroke where it helps
  (arrow shafts end in a soft point, like a stroke lifted off the paper). currentColor everywhere.
*/

type P = { size?: number; className?: string; title?: string };

function Svg({ size = 18, className = "", title, children }: P & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
    >
      {title && <title>{title}</title>}
      {children}
    </svg>
  );
}

/** Arrow →: a brush shaft (filled taper) and a light head. */
export function IconArrow(p: P) {
  return (
    <Svg {...p}>
      <path d="M3.2 10.7 Q 11 11.2 18.6 11.3 L 18.6 12.7 Q 11 12.8 3.2 13.3 Z" fill="currentColor" stroke="none" />
      <path d="M13.4 6.4 L19.2 12 L13.4 17.6" strokeWidth={1.9} />
    </Svg>
  );
}

/** Arrow ↗ for links that leave the site. */
export function IconExternal(p: P) {
  return (
    <Svg {...p}>
      <path d="M5.4 17.2 Q 11 12 16.6 6.4 L 17.6 7.4 Q 12 13 6.8 18.6 Z" fill="currentColor" stroke="none" />
      <path d="M9.2 6.2 H17.8 V14.8" strokeWidth={1.9} />
    </Svg>
  );
}

export function IconCopy(p: P) {
  return (
    <Svg {...p}>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2.4" />
      <path d="M15.5 8.5 V6.4 A1.9 1.9 0 0 0 13.6 4.5 H6.4 A1.9 1.9 0 0 0 4.5 6.4 V13.6 A1.9 1.9 0 0 0 6.4 15.5 H8.5" />
    </Svg>
  );
}

export function IconCheck(p: P) {
  return (
    <Svg {...p}>
      <path d="M5 12.6 L10 17.4 L19.4 7" strokeWidth={1.9} />
    </Svg>
  );
}

/** Wallet: a pouch with its clasp. */
export function IconWallet(p: P) {
  return (
    <Svg {...p}>
      <path d="M4.5 8.2 V17 A2.5 2.5 0 0 0 7 19.5 H18 A1.5 1.5 0 0 0 19.5 18 V10 A1.5 1.5 0 0 0 18 8.5 H6.8 A2.3 2.3 0 0 1 4.5 6.2 A2 2 0 0 1 6.5 4.5 H16.5" />
      <circle cx="16" cy="14" r="1.15" fill="currentColor" stroke="none" />
    </Svg>
  );
}

export function IconChevron(p: P) {
  return (
    <Svg {...p}>
      <path d="M6.5 9.5 L12 15 L17.5 9.5" />
    </Svg>
  );
}

/** Up, for "back to top". */
export function IconUp(p: P) {
  return (
    <Svg {...p}>
      <path d="M10.6 20.6 Q 11.2 13 11.3 5.6 L 12.7 5.6 Q 12.8 13 13.4 20.6 Z" fill="currentColor" stroke="none" />
      <path d="M6.4 10.4 L12 4.8 L17.6 10.4" strokeWidth={1.9} />
    </Svg>
  );
}

/** Play triangle with soft corners, for the film. */
export function IconPlay(p: P) {
  return (
    <Svg {...p}>
      <path d="M8.2 5.6 L18.4 11.4 A0.7 0.7 0 0 1 18.4 12.6 L8.2 18.4 A0.8 0.8 0 0 1 7 17.7 V6.3 A0.8 0.8 0 0 1 8.2 5.6 Z" fill="currentColor" stroke="none" />
    </Svg>
  );
}

export function IconPause(p: P) {
  return (
    <Svg {...p}>
      <path d="M9 6 V18 M15 6 V18" strokeWidth={2.4} />
    </Svg>
  );
}

/** Scroll cue: a seal stone that keeps pressing its vermilion mark. */
export function ScrollCue({ className = "" }: { className?: string }) {
  return (
    <svg width="26" height="40" viewBox="0 0 26 40" className={className} aria-hidden>
      <g className="cue-stone">
        <rect x="6" y="2" width="14" height="20" rx="3.2" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M9 20.5 H17" stroke="var(--color-shu)" strokeWidth="2" strokeLinecap="round" />
      </g>
      <g className="cue-mark">
        <rect x="7" y="32" width="12" height="5" rx="1.2" fill="var(--color-shu)" opacity="0.9" />
      </g>
      <path d="M3 37.5 H23" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

/** Sun, for light mode. */
export function IconSun(p: P) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="12" r="3.9" fill="currentColor" stroke="none" />
      <path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" strokeWidth={1.8} />
    </Svg>
  );
}

/** Crescent moon, for dark mode. */
export function IconMoon(p: P) {
  return (
    <Svg {...p}>
      <path d="M19.6 14.6A8 8 0 0 1 9.4 4.4a8 8 0 1 0 10.2 10.2Z" fill="currentColor" stroke="none" />
    </Svg>
  );
}

/** GitHub's mark, for the link to INKAN's source. */
export function IconGitHub(p: P) {
  return (
    <Svg {...p}>
      <path
        transform="translate(2 2) scale(1.25)"
        d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"
        fill="currentColor"
        stroke="none"
      />
    </Svg>
  );
}

/** X (formerly Twitter), for the link to INKAN's account. */
export function IconX(p: P) {
  return (
    <Svg {...p}>
      <path
        d="M17.75 3.5h2.9l-6.34 7.25L21.8 20.5h-5.84l-4.57-5.98-5.24 5.98H3.25l6.79-7.75L2.86 3.5h5.99l4.13 5.46 4.77-5.46Zm-1.02 15.28h1.61L7.97 5.13H6.24l10.49 13.65Z"
        fill="currentColor"
        stroke="none"
      />
    </Svg>
  );
}
