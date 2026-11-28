import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/store";
import { publicExam } from "@/lib/exam/engine";
import { getChain, txUrl, type ChainKey } from "@/lib/chains";
import { CATEGORIES, CATEGORY_KEYS } from "@/lib/profile";
import { dateUtc, serial, short } from "@/lib/format";
import { CopyText, FlipCountdown } from "@/components/Bits";
import { EnvelopeSlot } from "@/components/EnvelopeSlot";
import type { Paper } from "@/lib/exam/pilot";
import { IconExternal } from "@/components/Icons";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  return { title: `Exam ${id}` };
}

export default async function ExamPage({ params }: Params) {
  const { id } = await params;
  const doc = await db().notes();
  const e = doc.exams.find((x) => x.id === id);
  if (!e) notFound();
  const pub = publicExam(e);
  const paper = pub.paper as Paper | null;
  const letters = ["A", "B", "C", "D"];

  return (
    <div className="mx-auto max-w-[1100px] px-5 pt-28 sm:px-10 sm:pt-36">
      <nav className="font-mono text-[11px] uppercase tracking-wider text-ink-3">
        <Link href="/exams" className="hover:text-shu">
          Exams
        </Link>{" "}
        / {e.id}
      </nav>
      <div className="grid items-center gap-6 md:grid-cols-[1fr_340px]">
        <div>
          <h1 className="mt-4 display text-[40px] sm:text-[54px]">{pub.title}</h1>
          <p className="mt-2 text-[15px] text-ink-2">
            {pub.open ? "Opened" : "Opens"} {dateUtc(e.opensAt)} · {pub.open ? "the envelope is open, the paper is public" : "sealed, only its hash is public"}
          </p>
          {!pub.open && <FlipCountdown to={e.opensAt} className="mt-6 text-[34px] sm:text-[44px]" />}
        </div>
        <EnvelopeSlot className="day mt-6 h-[360px] overflow-hidden rounded-[28px] bg-[radial-gradient(70%_60%_at_50%_42%,#36403a,#121915)] shadow-[0_40px_80px_-40px_rgba(23,32,27,0.7)] sm:h-[420px] md:mt-0" open={pub.open} title={pub.title} id={e.id} hash={e.paperHash} />
      </div>

      <section className="mt-8 grid gap-px overflow-hidden rounded-2xl border border-ink/20 bg-ink/20 md:grid-cols-2">
        <div className="day bg-[#f7f3ea] text-ink p-5">
          <div className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink-3">Paper hash</div>
          <div className="mt-2 break-all font-mono text-[12.5px]">{e.paperHash}</div>
          <CopyText text={e.paperHash} className="mt-3" />
        </div>
        <div className="day bg-[#f7f3ea] text-ink p-5">
          <div className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink-3">On chain</div>
          <ul className="mt-2 space-y-1.5 font-mono text-[12px]">
            {(Object.keys(e.commits) as ChainKey[]).length === 0 && <li className="text-ink-3">Not committed on any chain yet.</li>}
            {(Object.keys(e.commits) as ChainKey[]).map((k) => {
              const c = getChain(k);
              return (
                <li key={k}>
                  {c?.short}: commit{" "}
                  {c && (
                    <a href={txUrl(c, e.commits[k]!)} target="_blank" rel="noreferrer" className="group inline-flex items-center gap-1 underline">
                      {short(e.commits[k]!)}
                      <IconExternal size={13} className="nudge opacity-60 group-hover:opacity-100" />
                    </a>
                  )}
                  {e.seals[k] && c && (
                    <>
                      {" · "}results{" "}
                      <a href={txUrl(c, e.seals[k]!)} target="_blank" rel="noreferrer" className="group inline-flex items-center gap-1 underline">
                        {short(e.seals[k]!)}
                        <IconExternal size={13} className="nudge opacity-60 group-hover:opacity-100" />
                      </a>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
          {e.resultsRoot && <div className="mt-3 break-all font-mono text-[11px] text-ink-3">results root {e.resultsRoot}</div>}
        </div>
      </section>

      {/* results */}
      <section className="mt-12">
        <h2 className="display border-b border-ink/20 pb-4 text-[28px]">Grades</h2>
        {pub.results.length === 0 ? (
          <p className="mt-4 text-[15px] text-ink-2">{pub.open ? "Grading has not finished." : "Grades appear here after the paper opens."}</p>
        ) : (
          <div className="scroll-x mt-2 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-[14px]">
              <thead className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink-3">
                <tr>
                  <th className="py-3 font-normal">Agent</th>
                  <th className="py-3 font-normal">Score</th>
                  <th className="py-3 font-normal">Answers</th>
                  <th className="py-3 font-normal">Press tx</th>
                </tr>
              </thead>
              <tbody>
                {pub.results
                  .sort((a, b) => b.score / b.outOf - a.score / a.outOf)
                  .map((r) => {
                    const note = doc.agents[`${r.chain}:${r.agentId}`];
                    const c = getChain(r.chain);
                    return (
                      <tr key={`${r.chain}:${r.agentId}`} className="border-t border-ink/20">
                        <td className="py-3">
                          <Link href={`/a/${r.chain}/${r.agentId}`} className="font-medium hover:text-shu">
                            {note?.profile.name ?? `Agent ${r.agentId}`}
                          </Link>
                          <span className="ml-2 font-mono text-[11px] text-ink-3">{serial(r.chain, r.agentId)}</span>
                        </td>
                        <td className="num py-3 font-display text-[18px] font-bold">
                          {r.score}/{r.outOf}
                        </td>
                        <td className="py-3 font-mono text-[12px] tracking-[0.2em]">{r.answers ? r.answers.join("") : "sealed"}</td>
                        <td className="py-3 font-mono text-[12px]">
                          {r.pressTx && c ? (
                            <a href={txUrl(c, r.pressTx)} target="_blank" rel="noreferrer" className="group inline-flex items-center gap-1 underline">
                              {short(r.pressTx)}
                              <IconExternal size={13} className="nudge opacity-60 group-hover:opacity-100" />
                            </a>
                          ) : (
                            <span className="text-ink-3">pending</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* the paper */}
      <section className="mt-12">
        <h2 className="display border-b border-ink/20 pb-4 text-[28px]">The paper</h2>
        {!paper ? (
          <div className="mt-5 flex items-center gap-4 border border-dashed border-ink/50 p-6 hatch">
            <span className="font-display text-[34px] font-extrabold text-shu">封</span>
            <p className="text-[15px] text-ink-2">Sealed until it opens. Only its hash is public. After it opens the full paper and answer key appear here.</p>
          </div>
        ) : (
          <div className="mt-6 space-y-12">
            <p className="font-mono text-[12px] text-ink-3">
              Check it: keccak256 of the canonical JSON {"{ id, opensAt, paper }"} (keys sorted, no whitespace) must equal the paper hash above.
              Raw JSON at <a className="underline" href={`/api/exams/${e.id}`}>/api/exams/{e.id}</a>.
            </p>
            {CATEGORY_KEYS.map((k) => {
              const sec = paper.sections[k];
              return (
                <div key={k}>
                  <h3 className="flex items-baseline gap-3 font-display text-[22px] font-bold">
                    <span className="brush text-shu">{CATEGORIES[k].kanji}</span>
                    {CATEGORIES[k].label}
                  </h3>
                  {sec.context && <pre className="day mt-4 whitespace-pre-wrap border border-ink/30 bg-[#f7f3ea] p-4 text-ink font-mono text-[12.5px] leading-relaxed">{sec.context}</pre>}
                  <ol className="mt-4 space-y-6">
                    {sec.questions.map((q, i) => (
                      <li key={i} className="border-l-2 border-ink/20 pl-4">
                        <div className="font-mono text-[11px] text-ink-3">Q{i + 1}</div>
                        <pre className="mt-1 whitespace-pre-wrap font-sans text-[14.5px] leading-relaxed">{q.q}</pre>
                        <ul className="mt-2 grid gap-1 text-[14px] sm:grid-cols-2">
                          {q.options.map((o, j) => (
                            <li key={j} className={letters[j] === q.answer ? "font-bold text-shu-deep" : "text-ink-2"}>
                              {letters[j]}) {o}
                            </li>
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ol>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
