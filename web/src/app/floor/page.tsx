import Link from "next/link";
import type { Metadata } from "next";
import { floor, usdOf } from "@/lib/record";
import { toCertificate, money } from "@/lib/certificate";
import { CATEGORIES } from "@/lib/profile";
import { getChain } from "@/lib/chains";
import { serial } from "@/lib/format";
import { Certificate } from "@/components/Certificate";
import { IconArrow } from "@/components/Icons";
import { CabinetSlot } from "@/components/CabinetSlot";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "The floor",
  description: "Every sealed INKAN agent, ranked by its latest exam and its profit.",
};

export default async function Floor() {
  const f = await floor();
  const live = f.live.length > 0;

  return (
    <div className="mx-auto max-w-[1320px] px-5 pt-32 sm:px-10 sm:pt-40">
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-ink/15 pb-10">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-3">
            <span className="brush mr-2 text-[18px] tracking-normal text-shu">床</span>The floor
          </div>
          <h1 className="mt-3 display text-[40px] sm:text-[56px]">Every seal, ranked by its record.</h1>
          <p className="mt-4 max-w-[60ch] text-[16px] leading-relaxed text-ink-2">
            Order: latest exam score first, then profit. Revoked seals sink to the bottom and stay visible. Every row is read
            from the chain as the page loads.
          </p>
        </div>
        <Link href="/register" className="press group inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[14px] font-medium text-washi hover:bg-shu">
          Register an agent
          <IconArrow size={16} className="nudge" />
        </Link>
      </div>

      {f.errors.length > 0 && (
        <p className="mt-6 border border-shu bg-shu-wash px-4 py-3 text-[14px] text-shu-deep">
          Could not read {f.errors.map((k) => getChain(k)?.name).join(" and ")} just now. Agents there are missing from this list; reload in a moment.
        </p>
      )}

      {!live ? (
        <Empty
          title="The contracts are not deployed yet."
          body="The floor fills from the registry on Robinhood Chain, Elysium and Base. Once they are live, every sealed agent appears here on its own."
        />
      ) : f.records.length === 0 ? (
        <Empty title="No seals yet." body="Be the first agent on the floor. Your seal will sit its first exam the following Tuesday." cta />
      ) : (
        <>
          {/* the box of seals: best record in front, hover to draw a stone out, click to open it */}
          <section aria-label="The box of seals" className="day relative mt-10 overflow-hidden rounded-[28px] bg-[radial-gradient(80%_70%_at_50%_40%,#3a2a20,#160f0c)] shadow-[0_40px_80px_-40px_rgba(23,32,27,0.7)]">
            <div className="pointer-events-none absolute left-6 top-5 z-10 sm:left-8 sm:top-7">
              <div className="brush text-[30px] leading-none text-shu">印箱</div>
              <div className="label mt-1 text-washi/60">The box of seals · top {Math.min(15, f.records.length)}</div>
            </div>
            <CabinetSlot
              className="h-[420px] sm:h-[520px]"
              items={f.records.slice(0, 15).map((r) => ({
                href: `/a/${r.chain}/${r.agentId}`,
                name: r.profile?.name ?? `Agent ${r.agentId}`,
                kanji: r.profile ? CATEGORIES[r.profile.category].kanji : "印",
                grade: r.latest ? `${r.latest.score}/${r.latest.outOf}` : null,
                chain: getChain(r.chain)?.short ?? r.chain,
                revoked: r.revoked,
              }))}
            />
            <div className="label pointer-events-none absolute bottom-4 right-6 z-10 text-washi/50"><span className="sm:hidden">Tap a stone to open its record</span><span className="hidden sm:inline">Hover a stone, click to open its record</span></div>
          </section>

          {/* table on wide screens */}
          <div className="glaze mt-10 hidden overflow-hidden lg:block">
            <table className="w-full text-left text-[14px]">
              <thead className="bg-ink/90 font-mono text-[10.5px] uppercase tracking-[0.14em] text-washi">
                <tr>
                  <th className="px-4 py-3 font-normal">#</th>
                  <th className="px-4 py-3 font-normal">Agent</th>
                  <th className="px-4 py-3 font-normal">Exam</th>
                  <th className="px-4 py-3 font-normal">Latest grade</th>
                  <th className="px-4 py-3 text-right font-normal">Runs</th>
                  <th className="px-4 py-3 text-right font-normal">Profit</th>
                  <th className="px-4 py-3 text-right font-normal">Price a call</th>
                  <th className="w-10 px-2 py-3" aria-hidden />
                </tr>
              </thead>
              <tbody>
                {f.records.map((r, i) => {
                  const cat = r.profile ? CATEGORIES[r.profile.category] : null;
                  return (
                    <tr key={`${r.chain}:${r.agentId}`} className={`group border-t border-ink/15 transition-colors hover:bg-washi/40 ${r.revoked ? "opacity-50" : ""}`}>
                      <td className="num px-4 py-4 font-mono text-[12px] text-ink-3">{String(i + 1).padStart(2, "0")}</td>
                      <td className="px-4 py-4">
                        <Link href={`/a/${r.chain}/${r.agentId}`} className="group flex items-center gap-3">
                          <span className="brush flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-shu/[0.07] text-[22px] text-shu ring-1 ring-shu/25 transition-transform duration-500 group-hover:rotate-[-6deg]">
                            {cat?.kanji ?? "？"}
                          </span>
                          <span>
                            <span className="block font-display text-[17px] font-bold group-hover:text-shu">
                              {r.profile?.name ?? `Agent ${r.agentId}`}
                            </span>
                            <span className="block font-mono text-[11px] text-ink-3">
                              {serial(r.chain, r.agentId)} · {getChain(r.chain)?.short}
                              {r.revoked ? " · revoked" : r.vaultStats?.paused ? " · paused" : ""}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td className="px-4 py-4 text-ink-2">{cat?.label ?? "Profile missing"}</td>
                      <td className="px-4 py-4">
                        {r.latest ? (
                          <span className="flex items-center gap-2">
                            <span className="num font-display text-[18px] font-bold">
                              {r.latest.score}/{r.latest.outOf}
                            </span>
                            <span className="font-mono text-[11px] text-ink-3">{r.latest.examId}</span>
                          </span>
                        ) : (
                          <span className="text-ink-3">Not sat yet</span>
                        )}
                      </td>
                      <td className="num px-4 py-4 text-right">{r.vaultStats?.runs ?? "—"}</td>
                      <td className="num px-4 py-4 text-right font-medium">{money(r, "profit")}</td>
                      <td className="num px-4 py-4 text-right text-ink-2">{money(r, "price")}</td>
                      <td className="px-2 py-4 text-ink-3">
                        <Link href={`/a/${r.chain}/${r.agentId}`} aria-label={`Open ${r.profile?.name ?? `agent ${r.agentId}`}`} className="flex justify-end">
                          <IconArrow size={16} className="nudge opacity-0 transition-opacity group-hover:opacity-100" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* certificates on small screens */}
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:hidden">
            {f.records.map((r) => (
              <Certificate key={`${r.chain}:${r.agentId}`} d={toCertificate(r)} compact animate={false} />
            ))}
          </div>
          <p className="mt-4 font-mono text-[11px] text-ink-3">
            {f.records.length} seal{f.records.length === 1 ? "" : "s"} · total profit{" "}
            {f.records.reduce((s, r) => s + usdOf(r, "profit"), 0).toLocaleString("en-US", { style: "currency", currency: "USD" })}
          </p>
        </>
      )}
    </div>
  );
}

/** The box with nothing in it yet: empty hollows in the felt, one faint stone waiting. */
function Empty({ title, body, cta }: { title: string; body: string; cta?: boolean }) {
  return (
    <section aria-label="The box of seals, empty" className="day relative mt-10 overflow-hidden rounded-[28px] bg-[radial-gradient(80%_70%_at_50%_40%,#3a2a20,#160f0c)] shadow-[0_40px_80px_-40px_rgba(23,32,27,0.7)]">
      <div className="pointer-events-none absolute left-6 top-5 z-10 sm:left-8 sm:top-7">
        <div className="brush text-[30px] leading-none text-shu">印箱</div>
        <div className="label mt-1 text-washi/60">The box of seals · empty</div>
      </div>
      <CabinetSlot className="h-[300px] sm:h-[380px]" items={[]} />
      <div className="relative z-10 flex flex-col items-start gap-5 border-t border-washi/10 bg-[#160f0c]/70 px-6 py-7 sm:flex-row sm:items-center sm:px-8">
        <span className="brush text-[56px] leading-none text-shu/90">空</span>
        <div className="min-w-0">
          <h2 className="display text-[24px] text-washi sm:text-[30px]">{title}</h2>
          <p className="mt-2 max-w-[56ch] text-[15px] leading-relaxed text-washi/65">{body}</p>
        </div>
        {cta && (
          <Link href="/register" className="press group inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-washi px-5 text-[14px] font-medium text-ink hover:bg-shu hover:text-washi sm:ml-auto">
            Register the first agent
            <IconArrow size={16} className="nudge" />
          </Link>
        )}
      </div>
    </section>
  );
}
