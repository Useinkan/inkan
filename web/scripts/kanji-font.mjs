// Scans src/ (and video/src if present) for Japanese characters and downloads tiny font subsets with only those glyphs:
//   brush kanji (Yuji Syuku) for display, Shippori Mincho for small kanji.
// woff2 for the site, ttf for the OG/Remotion renderers. Run again whenever new kanji are added:
//   node scripts/kanji-font.mjs
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const chars = new Set();
const walk = (d) => {
  if (!existsSync(d)) return;
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(tsx?|css)$/.test(f))
      for (const ch of readFileSync(p, "utf8")) if (/[　-ヿ一-鿿！-～]/.test(ch)) chars.add(ch);
  }
};
walk("src");
walk("remotion"); // the film, the share card and the social posts
walk("../video/src");
const text = [...chars].sort().join("");
console.log(`${chars.size} glyphs: ${text}`);

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36";
const jobs = [
  { family: "Yuji+Syuku", w: 400, out: "brush-kanji" },
  { family: "Shippori+Mincho", w: 500, out: "mincho-kanji-500" },
  { family: "Shippori+Mincho", w: 800, out: "mincho-kanji-800" },
];
mkdirSync("src/fonts/og", { recursive: true });
for (const j of jobs) {
  const api = `https://fonts.googleapis.com/css2?family=${j.family}:wght@${j.w}&text=${encodeURIComponent(text)}`;
  const woffCss = await (await fetch(api, { headers: { "user-agent": UA } })).text();
  const woffUrl = woffCss.match(/url\((https:[^)]+)\)/)?.[1];
  if (!woffUrl) throw new Error(`no woff2 for ${j.out}: ${woffCss.slice(0, 160)}`);
  const woff = Buffer.from(await (await fetch(woffUrl)).arrayBuffer());
  writeFileSync(`src/fonts/${j.out}.woff2`, woff);
  // TTF for renderers that cannot read woff2: Google serves TTF to an unknown client
  const ttfCss = await (await fetch(api)).text();
  const ttfUrl = ttfCss.match(/url\((https:[^)]+)\)/)?.[1];
  if (!ttfUrl) throw new Error(`no ttf for ${j.out}`);
  const ttf = Buffer.from(await (await fetch(ttfUrl)).arrayBuffer());
  writeFileSync(`src/fonts/og/${j.out}.ttf`, ttf);
  process.stdout.write(`${j.out}: woff2 ${woff.length} B, ttf ${ttf.length} B\n`);
}
