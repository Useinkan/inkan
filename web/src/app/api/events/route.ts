import { formatUnits } from "viem";
import { db } from "@/lib/store";
import { getChain } from "@/lib/chains";
import { serial } from "@/lib/format";
import type { Paper } from "@/lib/exam/pilot";
import type { TickerEvent } from "@/lib/events";

export const dynamic = "force-dynamic";

/** The latest things that happened, newest first: agents sealed, grades pressed, paid runs settled. */
export async function GET() {
  const store = db();
  const [notes, runs] = await Promise.all([store.notes(), store.recentRuns(20)]);
  const name = (chain: string, id: number) => notes.agents[`${chain}:${id}`]?.profile.name ?? `Agent ${id}`;
  const out: TickerEvent[] = [];

  for (const a of Object.values(notes.agents)) {
    out.push({
      kind: "sealed",
      at: a.noted,
      name: a.profile.name,
      serial: serial(a.chain, a.agentId),
      href: `/a/${a.chain}/${a.agentId}`,
      detail: getChain(a.chain)?.name ?? a.chain,
    });
  }
  for (const e of notes.exams) {
    if (!e.gradedAt) continue;
    const title = (e.paper as Paper | null)?.title ?? e.id;
    for (const r of Object.values(e.results)) {
      if (!r.pressTx) continue;
      out.push({
        kind: "pressed",
        at: e.gradedAt * 1000,
        name: name(r.chain, r.agentId),
        serial: serial(r.chain, r.agentId),
        href: `/a/${r.chain}/${r.agentId}`,
        detail: `${r.score}/${r.outOf} · ${title}`,
      });
    }
  }
  for (const r of runs) {
    if (r.status !== "settled") continue;
    const c = getChain(r.chain);
    const paid = c
      ? `${Number(formatUnits(BigInt(r.amount), c.pay.decimals)).toLocaleString("en-US", { maximumFractionDigits: 6 })} ${c.pay.symbol}`
      : r.amount;
    out.push({
      kind: "paid",
      at: r.finishedAt ?? r.createdAt,
      name: name(r.chain, r.agentId),
      serial: serial(r.chain, r.agentId),
      href: `/a/${r.chain}/${r.agentId}`,
      detail: paid,
    });
  }

  out.sort((a, b) => b.at - a.at);
  return Response.json({ events: out.slice(0, 18) }, { headers: { "cache-control": "public, s-maxage=15, stale-while-revalidate=60" } });
}
