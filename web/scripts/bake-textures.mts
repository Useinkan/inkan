// Bakes the per-pixel surfaces of the seal room to public/tex/*.webp, so no browser has to compute them.
// Run after changing src/components/three/proc.ts:   node scripts/bake-textures.ts
import { mkdirSync, writeFileSync } from "node:fs";
import { createCanvas } from "@napi-rs/canvas";
import { drawFaceBase, drawFaceSeal, drawImpression, drawPaste, drawStone, type Make } from "../src/components/three/proc.ts";

const make: Make = (w, h) => {
  const canvas = createCanvas(w, h);
  return { canvas, ctx: canvas.getContext("2d") as unknown as CanvasRenderingContext2D };
};

type NapiCanvas = ReturnType<typeof createCanvas>;
const out = "public/tex";
mkdirSync(out, { recursive: true });

function save(name: string, c: unknown, quality = 86) {
  const buf = (c as NapiCanvas).encode("webp", quality);
  return buf.then((b) => {
    writeFileSync(`${out}/${name}.webp`, b);
    console.log(`${name}.webp ${(b.length / 1024).toFixed(1)} KB`);
  });
}

const t0 = performance.now();
const stone = drawStone(make);
const base = drawFaceBase(make);
await Promise.all([
  save("stone", stone.map),
  save("stone-rough", stone.rough, 80),
  save("face-base", base),
  save("face-seal", drawFaceSeal(make, base)),
  save("impression", drawImpression(make), 90),
  save("paste", drawPaste(make)),
]);
console.log(`baked in ${Math.round(performance.now() - t0)} ms`);
