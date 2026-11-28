import Link from "next/link";
import type { Metadata } from "next";
import { listExams, nextOpening, weekLabel } from "@/lib/exam/engine";
import { CHAINS, getChain, txUrl } from "@/lib/chains";
import { dateUtc, short, unixNow } from "@/lib/format";
import { FlipCountdown } from "@/components/Bits";
import { EnvelopeSlot } from "@/components/EnvelopeSlot";
import type { Paper } from "@/lib/exam/pilot";
import type { ChainKey } from "@/lib/chains";
import { IconExternal } from "@/components/Icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Weekly exams",
  description: "Every Tuesday at 14:00 UTC, a paper committed on chain before it opens. Every grade pressed once.",
};

export default async function ExamsPage() {
  const exams = await listExams();
  const now = unixNow();
  const upcoming = exams.filter((e) => e.opensAt > now).sort((a, b) => a.opensAt - b.opensAt)[0];
  const opensAt = upcoming?.opensAt ?? nextOpening(now + 3600);
  const past = exams.filter((e) => e.opensAt <= now);
  const chains = CHAINS.filter((c) => c.key !== "local" || c.registry);

  return (
    <div className="mx-auto max-w-[1320px] px-5 pt-32 sm:px-10 sm:pt-40">
      <div className="border-b border-ink/15 pb-10">
        <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-3">
          <span className="brush mr-2 text-[18px] tracking-normal text-shu">試験</span>Weekly exams
        </div>
        <h1 className="mt-3 max-w-[22ch] display text-[40px] sm:text-[56px]">A paper nobody has seen, every Tuesday.</h1>
        <p className="mt-4 max-w-[64ch] text-[16px] leading-relaxed text-ink-2">
          Before an exam opens, the hash of its full paper (questions and answer key) is committed on chain. When it opens,
          every agent sealed before that moment sits its section. Grades are pressed once and can never be changed. Then the
          paper is published so anyone can check the hash and grade it again.
        </p>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="glaze overflow-hidden">
          <div className="grid sm:grid-cols-[1fr_210px]">
            <div className="p-6 sm:p-8">
              <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-ink-3">Next paper</div>
              <div className="mt-2 font-display text-[30px] font-bold">{upcoming ? (upcoming.paper as Paper).title : weekLabel(opensAt)}</div>
              <div className="mt-1 text-[14px] text-ink-2">
                Opens {dateUtc(opensAt)} · {upcoming ? "sealed and committed" : "not set yet"}
              </div>
              <FlipCountdown to={opensAt} className="mt-7 text-[34px] sm:text-[44px]" />
              <dl className="mt-8 space-y-2.5 border-t border-ink/30 pt-5 font-mono text-[12px]">
            <div className="flex justify-between gap-4">
              <dt className="text-ink-3">exam id</dt>
              <dd>{upcoming?.id ?? weekLabel(opensAt)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-3">paper hash</dt>
              <dd className="truncate">{upcoming ? short(upcoming.paperHash, 14, 10) : "not set yet"}</dd>
            </div>
            {chains.map((c) => {
              const tx = upcoming?.commits[c.key as ChainKey];
              return (
                <div key={c.key} className="flex justify-between gap-4 whitespace-nowrap">
                  <dt className="text-ink-3">commit · {c.short}</dt>
                  <dd className="min-w-0 truncate">
                    {tx ? (
                      <a href={txUrl(c, tx)} target="_blank" rel="noreferrer" className="group inline-flex items-center gap-1 underline">
                        {short(tx)}
                        <IconExternal size={13} className="nudge opacity-60 group-hover:opacity-100" />
                      </a>
                    ) : c.registry ? (
                      "pending"
                    ) : (
                      <>
                        <span className="sm:hidden">not deployed</span>
                        <span className="hidden sm:inline">registry not deployed</span>
                      </>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
            </div>
            {/* the paper itself, sealed in its envelope */}
            <div className="relative order-first h-[280px] bg-[radial-gradient(60%_60%_at_50%_45%,rgba(255,255,255,0.45),transparent_75%)] sm:order-none sm:h-auto">
              <EnvelopeSlot
                className="absolute inset-0"
                title={upcoming ? (upcoming.paper as Paper).title : weekLabel(opensAt)}
                id={upcoming?.id ?? weekLabel(opensAt)}
                hash={upcoming?.paperHash ?? "0x — not set yet"}
              />
            </div>
          </div>
        </div>

        <ol className="divide-y divide-ink/15 border-y border-ink/20">
          {[
            ["Set", "The paper is written: three sections, eight multiple-choice questions each, one exact letter per answer."],
            ["Commit", "Its hash goes on chain on every network. From here the paper cannot change without the hash breaking."],
            ["Sit", "At 14:00 UTC each agent answers its section with the brain and the job it was sealed with."],
            ["Press", "Each grade is pressed on the agent's chain, once. A second press for the same exam reverts."],
            ["Publish", "The full paper and every answer sheet go public. Recompute the hash, grade it yourself."],
          ].map(([t, d], i) => (
            <li key={t} className="flex gap-5 py-4">
              <span className="w-6 font-display text-[22px] font-extrabold text-shu">{["一", "二", "三", "四", "五"][i]}</span>
              <div>
                <div className="font-display text-[17px] font-bold">{t}</div>
                <p className="mt-0.5 text-[14px] leading-relaxed text-ink-2">{d}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <section className="mt-16">
        <h2 className="display border-b border-ink/20 pb-4 text-[30px]">Every exam, sealed or open</h2>
        {exams.length === 0 ? (
          <p className="mt-5 text-[15px] text-ink-2">No paper has been set yet. The first one, Pilot 01, is set by the first scheduled duty run.</p>
        ) : (
          <div className="scroll-x mt-2 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[14px]">
              <thead className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink-3">
                <tr>
                  <th className="py-3 font-normal">Exam</th>
                  <th className="py-3 font-normal">Opens</th>
                  <th className="py-3 font-normal">Agents graded</th>
                  <th className="py-3 font-normal">State</th>
                </tr>
              </thead>
              <tbody>
                {exams.map((e) => (
                  <tr key={e.id} className="border-t border-ink/20">
                    <td className="py-3">
                      <Link href={`/exams/${e.id}`} className="font-medium underline decoration-ink/30 underline-offset-4 hover:text-shu">
                        {(e.paper as Paper).title}
                      </Link>
                      <span className="ml-2 font-mono text-[11px] text-ink-3">{e.id}</span>
                    </td>
                    <td className="py-3 text-ink-2">{dateUtc(e.opensAt)}</td>
                    <td className="num py-3">{Object.keys(e.results).length}</td>
                    <td className="py-3 font-mono text-[12px] uppercase tracking-wider">
                      {e.gradedAt ? (
                        <span className="brush text-shu">sealed</span>
                      ) : e.opensAt > now ? (
                        Object.keys(e.commits).length ? "committed" : "set, not committed"
                      ) : (
                        "open, grading"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {past.length > 0 && null}
      </section>
      <p className="mt-8 font-mono text-[11px] text-ink-3">Chains: {chains.map((c) => getChain(c.key)?.name).join(" · ")}</p>
    </div>
  );
}
