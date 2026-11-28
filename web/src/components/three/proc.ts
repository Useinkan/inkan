/*
  Procedural surfaces for the seal room: pure drawing code, no DOM and no three.js, so it runs both in Node
  (scripts/bake-textures.ts writes them to public/tex at build time) and in a browser.
  Anything per-pixel lives here and is baked; only cheap vector drawing (text, gradients) happens at runtime.
*/

type Ctx = CanvasRenderingContext2D;
export type Make = (w: number, h: number) => { canvas: unknown; ctx: Ctx };

// ---------------------------------------------------------------- noise

function hash(x: number, y: number, seed: number) {
  let h = x * 374761393 + y * 668265263 + seed * 2147483647;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function valueNoise(x: number, y: number, seed: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const s = (t: number) => t * t * (3 - 2 * t);
  const a = hash(xi, yi, seed);
  const b = hash(xi + 1, yi, seed);
  const c = hash(xi, yi + 1, seed);
  const d = hash(xi + 1, yi + 1, seed);
  const u = s(xf);
  const v = s(yf);
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
}

export function fbm(x: number, y: number, seed = 1, oct = 5) {
  let sum = 0;
  let amp = 0.5;
  let f = 1;
  for (let i = 0; i < oct; i++) {
    sum += amp * valueNoise(x * f, y * f, seed + i * 17);
    f *= 2;
    amp *= 0.5;
  }
  return sum;
}

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);

// ---------------------------------------------------------------- the 印 strokes (same geometry as the logo, 100-unit box)

export const SEAL_STROKES: [number, number][][] = [
  [
    [24, 21],
    [42, 16.5],
  ],
  [
    [23, 23],
    [23, 77],
  ],
  [
    [23, 50],
    [42, 50],
  ],
  [
    [23, 77],
    [45, 74],
  ],
  [
    [57, 19],
    [81, 19],
    [81, 59],
    [73, 59],
  ],
  [
    [57, 19],
    [57, 85],
  ],
];

export function strokeSeal(ctx: Ctx, x: number, y: number, size: number, width: number) {
  const k = size / 100;
  ctx.lineCap = "square";
  ctx.lineJoin = "miter";
  ctx.lineWidth = width * k;
  for (const path of SEAL_STROKES) {
    ctx.beginPath();
    path.forEach(([px, py], i) => (i ? ctx.lineTo(x + px * k, y + py * k) : ctx.moveTo(x + px * k, y + py * k)));
    ctx.stroke();
  }
}

// ---------------------------------------------------------------- tianhuang stone

/** Honey-amber stone with cloudy depth and fine "radish-skin" lines, the mark of tianhuang. */
export function drawStone(make: Make, seed = 3) {
  const W = 512;
  const H = 1024;
  const m = make(W, H);
  const rm = make(W, H);
  const ctx = m.ctx;
  const img = ctx.createImageData(W, H);
  const rough = rm.ctx.createImageData(W, H);
  const honey = [236, 196, 120];
  const amber = [211, 150, 58];
  const deep = [190, 124, 46];
  for (let y = 0; y < H; y++) {
    const gy = y / H;
    for (let x = 0; x < W; x++) {
      const n = fbm(x / 140, y / 140, seed);
      const cloud = fbm(x / 60 + 9, y / 90, seed + 5);
      let col = gy < 0.5 ? mix(honey, amber, gy * 2) : mix(amber, deep, (gy - 0.5) * 2);
      col = mix(col, honey, Math.max(0, cloud - 0.5) * 1.4);
      col = mix(col, deep, Math.max(0, 0.4 - n) * 0.8);
      const i = (y * W + x) * 4;
      img.data[i] = col[0];
      img.data[i + 1] = col[1];
      img.data[i + 2] = col[2];
      img.data[i + 3] = 255;
      const r = 60 + n * 70;
      rough.data[i] = rough.data[i + 1] = rough.data[i + 2] = r;
      rough.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  rm.ctx.putImageData(rough, 0, 0);

  // radish-skin lines: fine, wandering, translucent veins running mostly lengthwise
  const r = rng(seed * 31);
  ctx.globalCompositeOperation = "multiply";
  for (let i = 0; i < 180; i++) {
    let x = r() * W;
    let y = r() * H;
    const len = 60 + r() * 260;
    ctx.strokeStyle = `rgba(150, 80, 30, ${0.05 + r() * 0.12})`;
    ctx.lineWidth = 0.6 + r() * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < len; s += 6) {
      x += (fbm(x / 40, y / 40, seed + 11) - 0.5) * 6;
      y += 5 + r() * 2;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // a few red "blood" flecks deep in the stone
  ctx.globalCompositeOperation = "source-over";
  for (let i = 0; i < 9; i++) {
    const x = r() * W;
    const y = r() * H;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 6 + r() * 18);
    g.addColorStop(0, "rgba(160, 60, 25, 0.22)");
    g.addColorStop(1, "rgba(160, 50, 25, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - 30, y - 30, 60, 60);
  }
  return { map: m.canvas, rough: rm.canvas };
}

// ---------------------------------------------------------------- the seal face and its print

/** The underside of the stone, inked: vermilion paste with a little grain. */
export function drawFaceBase(make: Make) {
  const S = 512;
  const { canvas, ctx } = make(S, S);
  ctx.fillStyle = "#a82c18";
  ctx.fillRect(0, 0, S, S);
  const img = ctx.getImageData(0, 0, S, S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const n = fbm(x / 18, y / 18, 41, 3);
      const i = (y * S + x) * 4;
      img.data[i] *= 0.82 + n * 0.3;
      img.data[i + 1] *= 0.8 + n * 0.3;
      img.data[i + 2] *= 0.8 + n * 0.3;
    }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** The inked face with 印 carved in, mirrored the way a seal is cut. */
export function drawFaceSeal(make: Make, base: unknown) {
  const S = 512;
  const { canvas, ctx } = make(S, S);
  ctx.drawImage(base as CanvasImageSource, 0, 0);
  ctx.strokeStyle = "#d9a44e";
  ctx.save();
  ctx.translate(S, 0);
  ctx.scale(-1, 1);
  strokeSeal(ctx, 30, 30, S - 60, 8.5);
  ctx.restore();
  return canvas;
}

/** What the seal leaves on paper: hakubun 印, uneven paste, ragged edge. Transparent elsewhere. */
export function drawImpression(make: Make, seed = 7) {
  const S = 512;
  const { canvas, ctx } = make(S, S);
  ctx.fillStyle = "#000";
  const pad = 26;
  ctx.beginPath();
  ctx.roundRect(pad, pad, S - pad * 2, S - pad * 2, 22);
  ctx.fill();
  ctx.globalCompositeOperation = "destination-out";
  ctx.strokeStyle = "#000";
  strokeSeal(ctx, pad, pad, S - pad * 2, 8.5);
  ctx.globalCompositeOperation = "source-over";
  const mask = ctx.getImageData(0, 0, S, S);
  const out = ctx.createImageData(S, S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4;
      if (!mask.data[i + 3]) continue;
      const n = fbm(x / 9, y / 9, seed, 4);
      const big = fbm(x / 70, y / 70, seed + 3, 3);
      const edge = Math.min(x - pad, y - pad, S - pad - x, S - pad - y);
      let a = 0.62 + big * 0.45 + (n - 0.5) * 0.5;
      if (edge < 10) a -= (10 - edge) * 0.06 * (0.5 + n);
      if (n > 0.78) a *= 0.35; // paste gaps
      a = Math.max(0, Math.min(1, a));
      out.data[i] = 186;
      out.data[i + 1] = 44 + n * 14;
      out.data[i + 2] = 26;
      out.data[i + 3] = a * 255;
    }
  ctx.clearRect(0, 0, S, S);
  ctx.putImageData(out, 0, 0);
  return canvas;
}

/** Seal paste in its dish. */
export function drawPaste(make: Make) {
  const S = 512;
  const { canvas, ctx } = make(S, S);
  const img = ctx.createImageData(S, S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const n = fbm(x / 22, y / 22, 13, 4);
      const swirl = fbm(x / 80 + n, y / 80, 17, 3);
      const i = (y * S + x) * 4;
      const k = 0.7 + n * 0.35 + swirl * 0.15;
      img.data[i] = 172 * k;
      img.data[i + 1] = 40 * k;
      img.data[i + 2] = 24 * k;
      img.data[i + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Washi fibres under the printed certificate (vector strokes, cheap). */
export function drawFibres(ctx: Ctx, W: number, H: number) {
  const r = rng(99);
  for (let i = 0; i < 1400; i++) {
    const x = r() * W;
    const y = r() * H;
    const len = 20 + r() * 90;
    const a = r() * Math.PI * 2;
    ctx.strokeStyle = `rgba(150, 135, 105, ${0.04 + r() * 0.08})`;
    ctx.lineWidth = 0.6 + r();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      x + Math.cos(a) * len * 0.5 + (r() - 0.5) * 20,
      y + Math.sin(a) * len * 0.5,
      x + Math.cos(a) * len,
      y + Math.sin(a) * len,
    );
    ctx.stroke();
  }
}
