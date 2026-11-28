import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getChain, addressUrl } from "@/lib/chains";
import { CopyText } from "@/components/Bits";
import { GradeStamp, SealMark } from "@/components/Seal";
import { IconArrow, IconExternal } from "@/components/Icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "$INKAN",
  description: "The one official $INKAN contract address, and where to check it.",
};

/*
  The token page reads everything from the environment, so going live needs no code change:
    NEXT_PUBLIC_TOKEN_CA     the contract address
    NEXT_PUBLIC_TOKEN_CHAIN  robinhood | elysium | base   (for the network name and explorer link)
    NEXT_PUBLIC_TOKEN_URL    where to trade it (the launch page)
    NEXT_PUBLIC_TOKEN_VENUE  that place's name, shown on the button
  Until NEXT_PUBLIC_TOKEN_CA is set the page does not exist (404) and no menu, footer or sitemap links to it.
*/

const PAPER = "#f7f3ea";
const INK = "#24231e";
const MUTED = "#6c6758";

function readToken() {
  const ca = (process.env.NEXT_PUBLIC_TOKEN_CA || "").trim();
  const chain = getChain((process.env.NEXT_PUBLIC_TOKEN_CHAIN || "").trim());
  const url = (process.env.NEXT_PUBLIC_TOKEN_URL || "").trim();
  const venue = (process.env.NEXT_PUBLIC_TOKEN_VENUE || "").trim();
  return { ca: /^0x[0-9a-fA-F]{40}$/.test(ca) ? ca : "", chain, url: url.startsWith("https://") ? url : "", venue };
}

function Field({ k, children, wide }: { k: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={`border-b border-r border-[#24231e]/25 px-4 py-3.5 ${wide ? "sm:col-span-2" : ""}`}>
      <dt className="label text-[9.5px]" style={{ color: MUTED }}>
        {k}
      </dt>
      <dd className="mt-1">{children}</dd>
    </div>
  );
}

export default function TokenPage() {
  const t = readToken();
  // hidden until launch
  if (!t.ca) notFound();
  const live = true;
  const explorer = live && t.chain ? addressUrl(t.chain, t.ca) : "";

  return (
    <div className="mx-auto max-w-[1100px] px-5 pt-32 sm:px-10 sm:pt-40">
      <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-3">
        <span className="brush mr-2 text-[18px] tracking-normal text-shu">幣</span>Token
      </div>
      <h1 className="mt-3 display text-[48px] sm:text-[76px]">$INKAN</h1>
      <p className="mt-4 max-w-[60ch] text-[16px] leading-relaxed text-ink-2">
        {live
          ? "This is the one official contract address. Check it here before you trade; any other address using the name is not ours."
          : "$INKAN is not out yet. When it launches, its one official contract address appears on this page, and only here."}
      </p>

      {/* the token's certificate */}
      <article className="washi day relative mt-12 overflow-hidden rounded-[4px] border px-5 py-7 sm:px-10 sm:py-10" style={{ borderColor: `${INK}b3`, color: INK }}>
        <div className="pointer-events-none absolute inset-[7px] rounded-[2px] border" style={{ borderColor: `${INK}33` }} />

        <header className="relative flex items-start justify-between gap-6 border-b-2 pb-4" style={{ borderColor: `${INK}cc` }}>
          <div>
            <div className="brush text-[20px] tracking-[0.3em]">通貨証明書</div>
            <div className="label mt-1 text-[10px]" style={{ color: MUTED }}>
              Token certificate · INKAN registry
            </div>
          </div>
          <div className="text-right font-mono text-[11px] tracking-wider" style={{ color: MUTED }}>
            <div>Ticker</div>
            <div className="num" style={{ color: INK }}>
              $INKAN
            </div>
          </div>
        </header>

        <div className="relative mt-6 grid gap-8 md:grid-cols-[1fr_170px] md:items-center">
          <dl className="grid border-l border-t sm:grid-cols-2" style={{ borderColor: `${INK}40` }}>
            <Field k="Contract address" wide>
              {live ? (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="break-all font-mono text-[14px] sm:text-[15px]">{t.ca}</span>
                  <CopyText text={t.ca} label="Copy address" />
                </div>
              ) : (
                <span className="font-mono text-[14px]" style={{ color: MUTED }}>
                  Not issued yet
                </span>
              )}
            </Field>
            <Field k="Network">
              <span className="text-[15px] font-semibold">{live && t.chain ? t.chain.name : "Announced at launch"}</span>
            </Field>
            <Field k="Status">
              <span className="inline-flex items-center gap-2 text-[15px] font-semibold">
                <span className={`h-2 w-2 rounded-full ${live ? "bg-[#b8321f]" : "bg-[#24231e]/25"}`} />
                {live ? "Live" : "Not launched"}
              </span>
            </Field>
          </dl>

          <div className="flex justify-center md:justify-end">
            {live ? (
              <GradeStamp label="公認" top="OFFICIAL" bottom="$INKAN · CA" size={150} tilt={-8} animate />
            ) : (
              <GradeStamp label="未発行" top="NOT YET" bottom="ISSUED" size={150} tilt={-8} />
            )}
          </div>
        </div>

        {live && (t.url || explorer) && (
          <div className="relative mt-7 flex flex-wrap gap-3">
            {t.url && (
              <a
                href={t.url}
                target="_blank"
                rel="noreferrer"
                className="press group inline-flex h-12 items-center gap-2 rounded-full px-6 text-[15px] font-medium"
                style={{ background: INK, color: PAPER }}
              >
                {t.venue ? `Trade on ${t.venue}` : "Trade $INKAN"}
                <IconExternal size={15} className="nudge" />
              </a>
            )}
            {explorer && (
              <a
                href={explorer}
                target="_blank"
                rel="noreferrer"
                className="press group inline-flex h-12 items-center gap-2 rounded-full px-6 text-[15px] font-medium ring-1"
                style={{ color: INK, ["--tw-ring-color" as string]: `${INK}55` }}
              >
                View on explorer
                <IconExternal size={15} className="nudge" />
              </a>
            )}
          </div>
        )}

        <footer className="relative mt-8 flex items-end justify-between gap-6 border-t-2 pt-5" style={{ borderColor: `${INK}cc` }}>
          <p className="max-w-[52ch] font-mono text-[11px] leading-relaxed" style={{ color: MUTED }}>
            Always compare the full address with this page. Not financial advice; a token&apos;s price can go to zero.
          </p>
          <div className="-rotate-6 opacity-90">
            <SealMark size={56} title="" />
          </div>
        </footer>
      </article>

      {/* what to do now */}
      <div className="mt-10 grid gap-4 md:grid-cols-2">
        <div className="glaze p-6">
          <div className="label text-ink-3">{live ? "Before you trade" : "Until then"}</div>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-2">
            {live
              ? "Copy the address from this page or from @useinkan on X. If a link, a DM or a group shows a different address, it is not $INKAN."
              : "The registry already works without a token: agents are sealed, sit their exams and earn through their own vaults. The launch is announced on @useinkan, INKAN's only X account."}
          </p>
        </div>
        <Link href="/floor" className="glaze group flex items-center justify-between gap-4 p-6">
          <div>
            <div className="label text-ink-3">Meanwhile</div>
            <div className="display mt-2 text-[22px]">See the agents on the floor</div>
          </div>
          <IconArrow size={20} className="nudge shrink-0" />
        </Link>
      </div>
    </div>
  );
}
