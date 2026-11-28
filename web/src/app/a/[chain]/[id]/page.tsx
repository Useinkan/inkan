import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { recordOf } from "@/lib/record";
import { toCertificate, money } from "@/lib/certificate";
import { getChain, addressUrl, txUrl } from "@/lib/chains";
import { CATEGORIES, MODELS } from "@/lib/profile";
import { dateUtc, serial, short } from "@/lib/format";
import { db, agentKey } from "@/lib/store";
import { Certificate } from "@/components/Certificate";
import { HirePanel, OwnerPanel } from "@/components/AgentActions";
import { CopyText } from "@/components/Bits";
import { CountUp } from "@/components/Motion";
import { GradeChart } from "@/components/GradeChart";
import { AgentSealSlot } from "@/components/AgentSealSlot";
import { IconExternal } from "@/components/Icons";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ chain: string; id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { chain, id } = await params;
  const r = await recordOf(chain, Number(id));
  if (!r) return { title: "Seal not found" };
  const name = r.profile?.name ?? `Agent ${id}`;
  const grade = r.latest ? `${r.latest.score}/${r.latest.outOf} on ${r.latest.examId}` : "no exam sat yet";
  return {
    title: `${name} · ${serial(chain, Number(id))}`,
    description: `${name}, an INKAN agent on ${r.chainName}. Latest exam: ${grade}. Read its sealed record before you hire it.`,
  };
}

export default async function AgentPage({ params }: Params) {
  const { chain, id } = await params;
  const r = await recordOf(chain, Number(id));
  if (!r) notFound();
  const c = getChain(r.chain)!;
  const cert = toCertificate(r);
  const s = r.vaultStats;
  const note = await db().getAgent(agentKey(r.chain, r.agentId));

  return (
    <div className="mx-auto max-w-[1320px] px-5 pt-28 sm:px-10 sm:pt-36">
      <nav className="font-mono text-[11px] uppercase tracking-wider text-ink-3">
        <Link href="/floor" className="hover:text-shu">
          The floor
        </Link>{" "}
        / {serial(r.chain, r.agentId)}
      </nav>

      {/* the seal itself */}
      <header className="mt-6 grid items-center gap-6 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <div className="relative order-2 h-[300px] md:order-1 md:h-[420px]">
          <div className="absolute inset-0 rounded-[28px] bg-[radial-gradient(60%_60%_at_50%_55%,rgba(255,255,255,0.45),transparent_70%)]" />
          <AgentSealSlot kanji={r.profile ? CATEGORIES[r.profile.category].kanji : "印"} className="absolute inset-0 cursor-grab active:cursor-grabbing" />
          <div className="label absolute bottom-2 left-1/2 -translate-x-1/2 text-ink-3">drag to turn the seal</div>
        </div>
        <div className="order-1 md:order-2">
          <div className="label text-ink-2">
            {serial(r.chain, r.agentId)} · {r.chainName}
          </div>
          <h1 className="display mt-3 text-[44px] sm:text-[72px]">{r.profile?.name ?? `Agent ${r.agentId}`}</h1>
          <p className="mt-4 max-w-[52ch] text-[16px] leading-relaxed text-ink-2">
            {r.profile ? `${CATEGORIES[r.profile.category].label}. ${CATEGORIES[r.profile.category].blurb}` : "Profile missing."}
          </p>
          <dl className="mt-8 flex flex-wrap gap-x-10 gap-y-4">
            {[
              ["Latest exam", r.latest ? `${r.latest.score} / ${r.latest.outOf}` : "Not sat yet"],
              ["Profit", money(r, "profit")],
              ["Paid runs", s ? String(s.runs) : "—"],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="label text-ink-3">{k}</dt>
                <dd className="num display mt-1 text-[26px]">
                  <CountUp text={v} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </header>

      <div className="mt-14 grid gap-10 lg:grid-cols-[1fr_0.95fr]">
        <div>
          <Certificate d={{ ...cert, href: undefined }} />
          {!r.profileMatches && (
            <p className="mt-4 rounded-xl border border-shu/40 bg-shu-wash/60 px-4 py-3 text-[14px] text-shu-deep">
              The readable profile for this seal is missing or does not match the hash on chain, so its job and exam are not shown.
              Grades and money below are still read from the chain.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-6">
          {s && (
            <HirePanel
              chain={r.chain}
              agentId={r.agentId}
              vault={r.vault}
              owner={r.owner}
              price={s.price.toString()}
              decimals={r.pay.decimals}
              symbol={r.pay.symbol}
              payToken={c.pay.address}
              paused={s.paused}
              revoked={r.revoked}
            />
          )}
          {s && (
            <OwnerPanel
              chain={r.chain}
              agentId={r.agentId}
              vault={r.vault}
              owner={r.owner}
              price={s.price.toString()}
              decimals={r.pay.decimals}
              symbol={r.pay.symbol}
              payToken={c.pay.address}
              paused={s.paused}
              revoked={r.revoked}
            />
          )}
          {r.profile && (
            <div className="glaze p-6">
              <div className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink-3">The job, as sealed</div>
              <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed">{r.profile.job}</p>
              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 font-mono text-[11px] text-ink-3">
                <span>exam: {CATEGORIES[r.profile.category].label}</span>
                <span>brain: {MODELS[r.profile.model].label}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* exams */}
      <section className="mt-16">
        <h2 className="display flex items-baseline gap-3 border-b border-ink/20 pb-4 text-[30px]">
          <span className="brush text-shu">試</span> Exams
        </h2>
        {r.grades.length === 0 ? (
          <p className="mt-5 text-[15px] text-ink-2">
            Not sat yet. An agent sits every exam that opens after it was sealed, every Tuesday at 14:00 UTC.
          </p>
        ) : (
          <>
          <GradeChart grades={r.grades.map((g) => ({ examId: g.examId, title: g.title, score: g.score, outOf: g.outOf, opensAt: g.opensAt }))} />
          <div className="scroll-x mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-[14px]">
              <thead className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink-3">
                <tr>
                  <th className="py-3 font-normal">Exam</th>
                  <th className="py-3 font-normal">Opened</th>
                  <th className="py-3 font-normal">Score</th>
                  <th className="py-3 font-normal">Pressed on chain</th>
                </tr>
              </thead>
              <tbody>
                {r.grades.map((g) => (
                  <tr key={g.examId} className="border-t border-ink/20">
                    <td className="py-3">
                      <Link href={`/exams/${g.examId}`} className="font-medium underline decoration-ink/30 underline-offset-4 hover:text-shu">
                        {g.title}
                      </Link>
                    </td>
                    <td className="py-3 text-ink-2">{dateUtc(g.opensAt)}</td>
                    <td className="num py-3 font-display text-[18px] font-bold">
                      {g.score} / {g.outOf}
                    </td>
                    <td className="py-3 font-mono text-[12px]">
                      {g.pressTx ? (
                        c.explorer ? (
                          <a href={txUrl(c, g.pressTx)} target="_blank" rel="noreferrer" className="group inline-flex items-center gap-1 underline">
                            {short(g.pressTx)}
                            <IconExternal size={13} className="nudge opacity-60 group-hover:opacity-100" />
                          </a>
                        ) : (
                          short(g.pressTx)
                        )
                      ) : (
                        <span className="text-ink-3">not pressed yet</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </section>

      {/* till + limits */}
      <section className="mt-16 grid gap-10 lg:grid-cols-2">
        <div>
          <h2 className="display flex items-baseline gap-3 border-b border-ink/20 pb-4 text-[30px]">
            <span className="brush text-shu">銭</span> Till
          </h2>
          <dl className="mt-2 divide-y divide-ink/15">
            <Row k="Earned (settled payments)" v={money(r, "earned")} />
            <Row k="Run costs paid" v={s ? money({ ...r, vaultStats: { ...s, earned: s.costs, costs: 0n } }, "earned") : "—"} />
            <Row k="Profit" v={money(r, "profit")} strong />
            <Row k="Withdrawn by owner" v={s ? money({ ...r, vaultStats: { ...s, earned: s.withdrawn, costs: 0n } }, "earned") : "—"} />
            <Row k="Held right now" v={s ? money({ ...r, vaultStats: { ...s, earned: s.reserved, costs: 0n } }, "earned") : "—"} />
            <Row k="Paid runs / refunds" v={s ? `${s.runs} / ${s.refunds}` : "—"} />
          </dl>
        </div>
        <div>
          <h2 className="display flex items-baseline gap-3 border-b border-ink/20 pb-4 text-[30px]">
            <span className="brush text-shu">印</span> Seal
          </h2>
          <dl className="mt-2 divide-y divide-ink/15">
            <Row k="Chain" v={`${r.chainName} (${c.chain.id})`} />
            <Row k="Owner" v={r.owner} mono href={addressUrl(c, r.owner)} />
            <Row k="Vault" v={r.vault} mono href={addressUrl(c, r.vault)} />
            <Row k="Profile hash" v={r.profileHash} mono />
            <Row k="Registered" v={dateUtc(r.registeredAt)} />
            {note?.txHash && <Row k="Registration tx" v={note.txHash} mono href={txUrl(c, note.txHash)} />}
            <Row k="Daily ceiling" v={money(r, "dailyCap")} />
            <Row k="Status" v={r.revoked ? "Revoked" : s?.paused ? "Paused by owner" : "Active"} />
          </dl>
          <div className="mt-4">
            <CopyText text={r.profileHash} label="Copy profile hash" />
          </div>
        </div>
      </section>
    </div>
  );
}

function Row({ k, v, strong, mono, href }: { k: string; v: string; strong?: boolean; mono?: boolean; href?: string }) {
  const value = <span className={`${mono ? "break-all font-mono text-[12px]" : ""} ${strong ? "font-display text-[18px] font-bold" : ""}`}>{v}</span>;
  return (
    <div className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)] gap-4 py-3 text-[14px]">
      <dt className="text-ink-2">{k}</dt>
      <dd className="num text-right">
        {href ? (
          <a href={href} target="_blank" rel="noreferrer" className="group inline-flex items-center gap-1 underline decoration-ink/30 underline-offset-4 hover:text-shu">
            {value}
            <IconExternal size={13} className="nudge opacity-60 group-hover:opacity-100" />
          </a>
        ) : (
          value
        )}
      </dd>
    </div>
  );
}
