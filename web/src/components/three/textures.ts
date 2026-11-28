"use client";

import * as THREE from "three";
import { drawFibres } from "./proc";

/*
  Textures for the seal room.
  Per-pixel surfaces are baked at build time (scripts/bake-textures.mts → public/tex) and only loaded here.
  Only cheap vector drawing (printed text, gradients) happens in the browser.
  Shared by the site scene and the Remotion film (which sets its own base path).
*/

let BASE = "/tex";
/** Remotion serves public files from its own path; it calls this with staticFile("tex"). */
export function setTextureBase(base: string) {
  BASE = base.replace(/\/$/, "");
}

export type BakedName = "stone" | "stone-rough" | "face-base" | "face-seal" | "impression" | "paste";
const cache = new Map<BakedName, Promise<THREE.Texture>>();

function load(name: BakedName, srgb = true) {
  let p = cache.get(name);
  if (!p) {
    p = new THREE.TextureLoader().loadAsync(`${BASE}/${name}.webp`).then((t) => {
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return t;
    });
    cache.set(name, p);
  }
  return p;
}

const NAMES: BakedName[] = ["stone", "stone-rough", "face-base", "face-seal", "impression", "paste"];
const resolved = new Map<BakedName, THREE.Texture>();

/** Fetch and decode every baked surface (about 130 KB). The scene mounts once this resolves, so nothing pops in. */
export async function ensureTextures() {
  const list = await Promise.all(NAMES.map((n) => load(n, n !== "stone-rough")));
  NAMES.forEach((n, i) => resolved.set(n, list[i]));
}

/** A baked texture, after ensureTextures() (synchronous, for useMemo). */
export function baked(name: BakedName): THREE.Texture {
  const t = resolved.get(name);
  if (!t) throw new Error(`texture ${name} used before ensureTextures()`);
  return t;
}

// ---------------------------------------------------------------- runtime canvases (cheap, vector only)

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
}

function toTexture(c: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/** The inked face with the agent's own kanji carved in (mirrored), drawn over the baked paste. */
export function kanjiFaceTexture(kanji: { text: string; font: string }) {
  const S = 512;
  const [c, ctx] = canvas(S, S);
  ctx.drawImage(baked("face-base").image as CanvasImageSource, 0, 0, S, S);
  ctx.fillStyle = "#d9a44e";
  ctx.font = kanji.font.replace("{px}", `${S * 0.78}px`);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.translate(S / 2, S / 2);
  ctx.scale(-1, 1); // a seal face is carved mirrored
  ctx.fillText(kanji.text, 0, S * 0.03);
  return toTexture(c);
}

export type PaperPrint = {
  serial: string;
  name: string;
  lines: [string, string][];
  fonts: { latin: string; mono: string; kanji: string };
};

/** The certificate printed on washi. */
export function paperTexture(p: PaperPrint) {
  const W = 1700;
  const H = 1150;
  const [c, ctx] = canvas(W, H);
  ctx.fillStyle = "#f2eee3";
  ctx.fillRect(0, 0, W, H);
  drawFibres(ctx, W, H);
  ctx.strokeStyle = "#2b2a24";
  ctx.lineWidth = 3;
  ctx.strokeRect(70, 70, W - 140, H - 140);
  ctx.lineWidth = 1;
  ctx.strokeRect(84, 84, W - 168, H - 168);

  const ink = "#24231e";
  ctx.fillStyle = ink;
  ctx.font = `48px ${p.fonts.kanji}`;
  ctx.fillText("印鑑登録証明書", 140, 190);
  ctx.font = `500 24px ${p.fonts.mono}`;
  ctx.fillStyle = "#6c6758";
  ctx.fillText("SEAL CERTIFICATE · INKAN REGISTRY", 140, 236);
  ctx.textAlign = "right";
  ctx.fillStyle = ink;
  ctx.font = `500 30px ${p.fonts.mono}`;
  ctx.fillText(p.serial, W - 140, 190);
  ctx.textAlign = "left";
  ctx.fillRect(140, 270, W - 280, 3);

  ctx.font = `800 96px ${p.fonts.latin}`;
  ctx.fillText(p.name, 140, 400);

  const top = 470;
  const rowH = 96;
  const colW = (W - 280) / 2;
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#6c6758";
  p.lines.slice(0, 8).forEach(([k, v], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 140 + col * colW;
    const y = top + row * rowH;
    ctx.strokeRect(x, y, colW, rowH);
    ctx.fillStyle = "#6c6758";
    ctx.font = `500 20px ${p.fonts.mono}`;
    ctx.fillText(k.toUpperCase(), x + 22, y + 34);
    ctx.fillStyle = ink;
    ctx.font = `700 34px ${p.fonts.latin}`;
    ctx.fillText(v, x + 22, y + 76);
  });
  return toTexture(c);
}

/** Read the CSS font-family that next/font generated for a variable, for drawing on canvas. */
export function cssFont(varName: string, fallback: string) {
  if (typeof window === "undefined") return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  return v || fallback;
}

/** A pool of light on the glaze that fades exactly into the page colour at its edge. */
export function floorTexture(field = "#bac6b5", night = false) {
  const S = 512;
  const [c, ctx] = canvas(S, S);
  ctx.fillStyle = field;
  ctx.fillRect(0, 0, S, S);
  const g = ctx.createRadialGradient(S * 0.5, S * 0.5, 0, S * 0.5, S * 0.5, S * 0.5);
  if (night) {
    // a warm lamp pool on the dark glaze
    g.addColorStop(0, "rgba(92, 82, 62, 0.9)");
    g.addColorStop(0.35, "rgba(52, 54, 44, 0.6)");
    g.addColorStop(1, "rgba(20, 27, 23, 0)");
  } else {
    g.addColorStop(0, "rgba(232, 238, 228, 0.85)");
    g.addColorStop(0.35, "rgba(214, 223, 210, 0.55)");
    g.addColorStop(1, "rgba(186, 198, 181, 0)");
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return toTexture(c);
}

/** A soft round shadow, for the moving stone (cheaper than re-rendering contact shadows every frame). */
export function blobTexture() {
  const S = 128;
  const [c, ctx] = canvas(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, "rgba(20, 32, 25, 0.55)");
  g.addColorStop(0.5, "rgba(20, 32, 25, 0.22)");
  g.addColorStop(1, "rgba(20, 32, 25, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return toTexture(c);
}

/** Gold-leaf side inscription (側款), carved into the stone: vertical kanji, then a signature along the stone. */
export function inscriptionTexture(font: string, text = "印鑑", signature?: string) {
  const W = 128;
  const H = 512;
  const [c, ctx] = canvas(W, H);
  ctx.fillStyle = "#e9c46a";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `96px ${font}`;
  [...text].forEach((ch, i) => ctx.fillText(ch, W / 2, 80 + i * 112));
  const sig = (signature ?? "INKAN").toUpperCase().slice(0, 18);
  if (sig.length <= 6) {
    ctx.font = `600 22px ${font}`;
    ctx.fillText(sig, W / 2, 80 + text.length * 112);
  } else {
    // longer names run down the stone, like the spine of a book
    ctx.save();
    ctx.translate(W / 2, 80 + text.length * 112 + 40);
    ctx.rotate(Math.PI / 2);
    ctx.font = `600 ${Math.max(13, 22 - (sig.length - 6))}px ${font}`;
    ctx.textAlign = "left";
    ctx.fillText(sig, -10, 0);
    ctx.restore();
  }
  return toTexture(c);
}
