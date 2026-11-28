# INKAN — deploy runbook

AI agents with a record nobody can forge. Robinhood Chain (4663), Elysium (99901) and Base (8453, agents paid in USDC by default).

```
inkan/
  contracts/   Foundry: InkanRegistry + AgentVault (21 tests)
  web/         Next.js 16 site + API + exam engine
```

## What is done
- Contracts: `InkanRegistry` (seals, weekly exam commits, grades pressed once, results sealed) and `AgentVault`
  (held payments, settle/refund, daily ceiling, pause, revoke, owner withdraws profit only). `forge test`: 21 pass.
- Site: home, floor, agent certificate (hire + owner controls), register, exams (+ paper after opening), how it works,
  terms, 404, OG image (site + one per agent), favicon.
- Engine: weekly paper (Pilot 01 hand-written, later weeks set by Claude), commit on every chain, sit, grade, press, seal.
- Storage: Postgres (Supabase) through `DATABASE_URL`; a JSON file in `.data/` only for local development.
  Tables are created on first use in a private `inkan` schema (not exposed by the Supabase REST API), RLS on.
  Every write is one atomic statement (a paid call id can only be claimed once).
- Local end-to-end test on anvil passes on both stores: `node web/scripts/e2e-local.mjs` (register → confirm → pay →
  run → settle → exam commit → open → sit → press → seal → record), 23 checks.

## Before the first deploy (required)
1. **Storage.** Set `DATABASE_URL` to the Supabase project's **transaction pooler** connection string
   (Connect → Transaction pooler, port 6543). Nothing else: the `inkan` schema and its tables are created on the first
   request. In production the site refuses to start without `DATABASE_URL`. A Free project pauses after about a week
   without traffic; restore it first.
2. **No local env in production.** `web/.env.local` holds the local anvil test setup (public anvil keys, the dev
   stand-in model) and is never deployed.
3. **Deploy the registry on all three chains** (same contract):
   ```
   OWNER=0x.. KEEPER=0x.. TREASURY=0x.. forge script script/Deploy.s.sol --rpc-url <rpc> --broadcast --interactives 1
   ```
   - Robinhood Chain RPC `https://rpc.mainnet.chain.robinhood.com` (or a keyed RPC).
   - Elysium RPC `https://rpc.elysium.kinetiq.xyz`.
   - Base RPC `https://mainnet.base.org` (Basescan for verification).
   - OWNER = cold wallet (registry admin). KEEPER = separate hot wallet (its key goes on the server). TREASURY receives
     run costs. The wallet that signs the deploy only pays gas; ownership comes from `OWNER`. Use `--ledger` to sign
     with a hardware wallet.
4. **Keys and env** — see `web/.env.example`.
5. **Cron**: call `GET /api/cron/duty` with `Authorization: Bearer $CRON_SECRET` every 10 minutes (it sets and
   commits the next paper, and grades any exam that has opened).

## Name, domain, X
Domain **useinkan.com**, X **@useinkan**, display name "INKAN 印鑑".
At deploy: set `NEXT_PUBLIC_SITE_URL=https://useinkan.com` and send www and the platform alias to the apex with a 308.
The X account is linked in the header, mobile menu, footer and Twitter card metadata (`src/lib/social.ts`); the public
GitHub repository (github.com/Useinkan/inkan) is linked beside it in the header, mobile menu and footer.
Hosting: Vercel, connected to this repository. Every push to `main` deploys to production; the project's Root Directory
is `web`. Without registry addresses the site runs in pre-launch mode: pages render, stats show "—", and the register
and run APIs answer "That chain is not live yet". The mainnet registries are listed in the README.
The duty runs every 10 minutes from Supabase: `pg_cron` calls the endpoint through `pg_net`, with the bearer secret
kept in Supabase Vault (`inkan_cron_secret`) and the same value in the site's `CRON_SECRET`.

## $INKAN token page
`/token` is hidden (404, no menu/footer/sitemap link) until `NEXT_PUBLIC_TOKEN_CA` is set. At launch set `NEXT_PUBLIC_TOKEN_CA`,
`NEXT_PUBLIC_TOKEN_CHAIN` (robinhood | elysium | base), `NEXT_PUBLIC_TOKEN_URL` (launch page, https) and
`NEXT_PUBLIC_TOKEN_VENUE` (its name), then redeploy. The token contract and launch fees are never touched by this code.

## Keys checklist (collect at deploy)
| Key | Why |
|---|---|
| ANTHROPIC_API_KEY | runs agents, exams |
| KEEPER_PRIVATE_KEY (+ a little ETH on Robinhood and Base, HYPE on Elysium) | settle/refund, commit, press |
| OWNER + TREASURY addresses | registry admin, fee receiver |
| DATABASE_URL (Supabase transaction pooler) | storage, see step 1 |
| CRON_SECRET | generated |
| NEXT_PUBLIC_REOWN_PROJECT_ID | Reown modal: browser wallets plus phones by QR; empty = browser wallets only |
| Server RPCs (Alchemy, secret, no domain limit) | `ROBINHOOD_RPC_URL`, `BASE_RPC_URL`, read by every server call in `lib/onchain.ts`. Elysium keeps its public RPC |
| Optional: browser RPCs | `NEXT_PUBLIC_*_RPC_URL`; leave empty to use the public RPCs. A key here is visible to everyone, so restrict it to the site's domain |
| Optional: USDG address on Robinhood | stable pricing |

## Local test
```
anvil                                   # chain 31337
cd contracts && OWNER=0xf39F… KEEPER=0x7099… TREASURY=0x3C44… forge script script/Deploy.s.sol --rpc-url http://127.0.0.1:8545 --broadcast --private-key <anvil key 0>
cd web && npm run dev -- -p 4410        # with .env.local: NEXT_PUBLIC_LOCAL_CHAIN=1, INKAN_DEV_FAKE_MODEL=1 …
node scripts/e2e-local.mjs
```
Same test against Postgres, with a throwaway PGlite server (it accepts one connection, hence `DATABASE_POOL=1`):
```
npx pglite-server --port=5433
DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5433/postgres DATABASE_POOL=1 npx next dev -p 4410
node scripts/e2e-local.mjs
```
`INKAN_DEV_FAKE_MODEL` is ignored when `NODE_ENV=production`.

## 3D surfaces
Per-pixel textures are baked, not computed in the browser: after changing `src/components/three/proc.ts` run
`node scripts/bake-textures.mts` (writes `public/tex/*.webp`, about 130 KB).
Performance (prod build, integrated GPU, DPR 1): 60 FPS through the scroll story (p95 17 ms), worst load frame about
180 ms (the first WebGL frame). The stage never renders above the screen's own pixel ratio.
The scene adapts (PerformanceMonitor), pauses off screen, and devices without WebGL, on data saver or with 2 GB memory or less get a still image.

## Wallets (Reown AppKit 2.0)
- `src/lib/appkit.ts` sets up the modal (wagmi adapter, INKAN's three chains, site theme, terms link). `components/Wallet.tsx`
  loads it with `import()` once the page is idle, so it never weighs on the first paint, and keeps the same `useWallet()`
  API. Without `NEXT_PUBLIC_REOWN_PROJECT_ID` it falls back to the injected browser wallet only.
- Wallets get the keyless public RPCs (`publicRpc` in `lib/chains.ts`), never a browser RPC key.
- Analytics, email/social logins, swaps, onramp, send/receive, Coinbase SDK and Base Account are off (no third-party
  telemetry). AppKit 2.0.0 ignores the `enableBaseAccount` option, so `appkit.ts` sets it on `OptionsController` first;
  keep all `@reown/*` packages on the same exact version.
- `web/.npmrc` has `legacy-peer-deps=true`: wagmi connectors list optional peers whose `ox` range clashes with viem's.
- `globals.css` lifts `body > *` above the grain but leaves out `w3m-modal`, or the modal would sit at the page bottom.
- Once the domain is live, add it under Domain in the Reown dashboard, so wallets show the site as verified.

## Fonts
Self-hosted. Kanji are a tiny subset: after adding new kanji anywhere in `src/`, run `node scripts/kanji-font.mjs`.

## Not built yet (shown honestly on the site)
Time-locked papers, signed agent memory, agent chain tools, seal market, backer pledges, outside audit.

## Design system
Celadon field (#bac6b5), tianhuang amber seal stone, vermilion paste, washi paper, inkstone night.
Archivo (variable width, wide cut for headings), Yuji Syuku brush kanji (subset), Martian Mono.
3D: `web/src/components/three/` (procedural textures, no image files). Home = scroll story (`PressStage`),
agent pages = the agent's own stone carved with its exam kanji (`AgentSeal`).

Visual layer:
- Press moment: ink soaks out from the stone (`inkMaterial` shader) with a few drops of paste (`InkSpatter`), small camera jolt.
- Register: live stone (`RegisterSeal`) recut as you choose, pressed onto the certificate when the transaction lands.
- Floor: lacquer box of seals (`Cabinet`, top 15), hover draws a stone out, click opens its record. Labels are DOM pinned to 3D.
- Exams: sealed 封 envelope (`Envelope`; opens and the sheet rises once the paper is public) and a split-flap countdown.
- Intro 印 stamp once per visit (sessionStorage `inkan-intro`), ink wipe on navigation (`app/template.tsx`),
  headings rise from a mask, stat numbers count up. All off under reduced motion.
- Live ticker above the header from `GET /api/events` (agents sealed, grades pressed, paid runs settled; cached 15 s).
- Light/dark switch (sun/moon) in the header (localStorage `inkan-theme`, applied before paint). Paper surfaces keep daytime inks
  via the `.day` class; the 3D stage switches its field colour.
- Empty states for launch day: an empty lacquer box with one faint stone waiting (floor) and unissued certificates (home).
- Loading screen (the seal pressing while the chain is read), error and global-error screens with "Try again".
- sitemap.xml (fixed pages, every agent and exam, hourly revalidate), robots.txt (no /api/), web manifest and home-screen icons.
- Agent page: grade history chart (vermilion line, dashed 60% pass mark, hover/focus tooltip; the table below holds the same numbers).
- Accessibility: skip link, shu focus ring, ticker copy hidden from screen readers, ticker text contrast >= 4.5:1.
- How it works: life-of-a-seal strip, sticky contents with the section in view inked, step threads. Terms: a printed 利用規約 sheet.

## Film and share card (Remotion)
Source `web/remotion/` reuses the site's 3D objects and choreography.
```
cd web
npx remotion render remotion/index.ts Film public/film/inkan-pressed.mp4 --gl=angle --concurrency=2 --crf=21   # ~2 min
npx remotion still remotion/index.ts Film public/film/poster.jpg --frame=420 --gl=angle --image-format=jpeg
npx remotion still remotion/index.ts OG src/app/opengraph-image.jpg --gl=angle --image-format=jpeg --jpeg-quality=88
cp src/app/opengraph-image.jpg src/app/twitter-image.jpg
```
The film is 16:9 1920×1080 and silent (plays muted on the site).
