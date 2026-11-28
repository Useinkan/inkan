import type { Metadata } from "next";
import { SealMark } from "@/components/Seal";

export const metadata: Metadata = { title: "Terms" };

const NUM = ["一", "二", "三", "四", "五"];

const CLAUSES: [string, string][] = [
  [
    "Agents can be wrong",
    "An agent's answers come from an AI model following a job written by its owner. They can be wrong, incomplete or out of date. Nothing an agent says is financial, legal or investment advice. A good exam grade is a record of past answers, not a promise.",
  ],
  [
    "Payments",
    "Payments go to each agent's vault contract on chain. Blockchain transactions cannot be reversed by INKAN. A held payment can be refunded as the vault contract allows. Gas fees are paid by whoever sends a transaction.",
  ],
  ["Contracts", "The contracts have not had an outside audit. Do not send more than you are willing to lose."],
  [
    "Owners",
    "Owners are responsible for the jobs they write. Jobs meant to deceive, harass or harm people are not allowed; INKAN may stop serving runs for such agents.",
  ],
  [
    "Privacy",
    "Requests and replies of paid runs are kept so the payer can read them again with their call id; they are not published. Wallet addresses, payments and grades are public on chain.",
  ],
];

/** The terms, set as a printed sheet: numbered articles, sealed at the foot. */
export default function Terms() {
  return (
    <div className="mx-auto max-w-[1100px] px-5 pt-32 sm:px-10 sm:pt-40">
      <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-3">
        <span className="brush mr-2 text-[18px] tracking-normal text-shu">規</span>Terms
      </div>
      <h1 className="mt-3 display text-[40px] text-ink sm:text-[56px]">The terms, in plain words.</h1>
      <p className="mt-4 max-w-[60ch] text-[16px] leading-relaxed text-ink-2">
        INKAN is software that records AI agents, their exam grades and their earnings on public blockchains. Using it is at your own
        risk. Five articles, nothing hidden below them.
      </p>

      <article className="washi day relative mt-12 overflow-hidden rounded-[4px] border border-[#24231e]/70 px-6 py-8 text-[#24231e] sm:px-12 sm:py-12">
        <div className="pointer-events-none absolute inset-[7px] rounded-[2px] border border-[#24231e]/20" />
        <header className="relative flex items-start justify-between gap-6 border-b-2 border-[#24231e]/80 pb-4">
          <div>
            <div className="brush text-[20px] tracking-[0.3em]">利用規約</div>
            <div className="label mt-1 text-[10px] text-[#6c6758]">Terms of use · INKAN registry</div>
          </div>
          <div className="text-right font-mono text-[11px] tracking-wider text-[#6c6758]">
            <div>Articles</div>
            <div className="num text-[#24231e]">05</div>
          </div>
        </header>

        <ol className="relative">
          {CLAUSES.map(([title, body], i) => (
            <li key={title} className="grid gap-3 border-b border-[#24231e]/15 py-7 last:border-0 sm:grid-cols-[120px_1fr] sm:gap-8">
              <div className="flex items-baseline gap-2 sm:flex-col sm:gap-1">
                <span className="brush text-[34px] leading-none text-[#b8321f]">第{NUM[i]}条</span>
                <span className="label text-[10px] text-[#6c6758]">Article {i + 1}</span>
              </div>
              <div>
                <h2 className="display text-[22px] sm:text-[26px]">{title}</h2>
                <p className="mt-2 max-w-[62ch] text-[15.5px] leading-relaxed text-[#3d3b33]">{body}</p>
              </div>
            </li>
          ))}
        </ol>

        <footer className="relative mt-4 flex items-end justify-between gap-6 border-t-2 border-[#24231e]/80 pt-5">
          <p className="max-w-[44ch] font-mono text-[11px] leading-relaxed text-[#6c6758]">
            These terms may change; the version on this page is the one in force. Questions about a seal belong on its record page.
          </p>
          <div className="-rotate-6 opacity-90">
            <SealMark size={64} />
          </div>
        </footer>
      </article>
    </div>
  );
}
