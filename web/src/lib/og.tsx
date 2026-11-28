import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const OG_SIZE = { width: 1200, height: 630 };
export const C = {
  field: "#bac6b5",
  washi: "#f2eee3",
  ink: "#17201b",
  ink2: "#2a352f",
  ink3: "#3f4c44",
  print: "#24231e",
  printSoft: "#6c6758",
  shu: "#b8321f",
};

let fonts: Promise<{ name: string; data: Buffer; weight: 400 | 500 | 800; style: "normal" }[]> | null = null;

// Each path is written inline so the bundler traces just these files (src/fonts/og).
export function ogFonts() {
  fonts ??= Promise.all([
    readFile(path.join(process.cwd(), "src/fonts/og/archivo-latin-800-normal.woff")).then((data) => ({ name: "Archivo", data, weight: 800 as const, style: "normal" as const })),
    readFile(path.join(process.cwd(), "src/fonts/og/archivo-latin-500-normal.woff")).then((data) => ({ name: "Archivo", data, weight: 500 as const, style: "normal" as const })),
    readFile(path.join(process.cwd(), "src/fonts/og/brush-kanji.ttf")).then((data) => ({ name: "Brush", data, weight: 400 as const, style: "normal" as const })),
    readFile(path.join(process.cwd(), "src/fonts/og/martian-500.ttf")).then((data) => ({ name: "Martian", data, weight: 500 as const, style: "normal" as const })),
  ]);
  return fonts;
}

/** The 印 seal, same geometry as the site mark. */
export function OgSeal({ size, color = C.shu, ground = C.field }: { size: number; color?: string; ground?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100">
      <path
        d="M9 11.5 Q9 8 12.5 8.4 L50 7.6 L88 8.6 Q92 8.8 91.6 12.6 L92.2 50 L91.4 87.8 Q91.2 91.8 87.4 91.6 L50 92.4 L12.2 91.4 Q8.4 91.2 8.6 87.6 L7.8 50 Z"
        fill={color}
      />
      <g fill="none" stroke={ground} strokeWidth="8.5" strokeLinecap="square" strokeLinejoin="miter">
        <path d="M24 21 L42 16.5" />
        <path d="M23 23 V77" />
        <path d="M23 50 H42" />
        <path d="M23 77 L45 74" />
        <path d="M57 19 H81 V59 H73" />
        <path d="M57 19 V85" />
      </g>
    </svg>
  );
}

/** A round grade stamp in seal paste. */
export function OgStamp({ size, kanji, top, bottom }: { size: number; kanji: string; top: string; bottom: string }) {
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size,
        border: `${Math.round(size * 0.035)}px solid ${C.shu}`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        transform: "rotate(-9deg)",
        opacity: 0.9,
      }}
    >
      <div
        style={{
          width: size * 0.86,
          height: size * 0.86,
          borderRadius: size,
          border: `2px solid ${C.shu}`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          color: C.shu,
        }}
      >
        <div style={{ fontFamily: "Martian", fontSize: size * 0.07, letterSpacing: 2 }}>{top}</div>
        <div
          style={{
            fontFamily: "Brush",
            fontSize: size * 0.3,
            lineHeight: 1,
            margin: `${size * 0.03}px 0`,
            padding: `${size * 0.02}px ${size * 0.08}px`,
            borderTop: `2px solid ${C.shu}`,
            borderBottom: `2px solid ${C.shu}`,
          }}
        >
          {kanji}
        </div>
        <div style={{ fontFamily: "Martian", fontSize: size * 0.06, letterSpacing: 1 }}>{bottom}</div>
      </div>
    </div>
  );
}
