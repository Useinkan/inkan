import "server-only";
import { formatUnits, type Address, type Hex } from "viem";
import { getChain, liveChains, type ChainKey } from "./chains";
import { readAgent, readAllAgents, readVault, type ChainAgent, type VaultStats } from "./onchain";
import { profileHash, type Profile } from "./profile";
import { db, agentKey, type ExamNote, type Notes } from "./store";
import { usdPerUnit } from "./prices";

export type GradeLine = {
  examId: string;
  title: string;
  opensAt: number;
  score: number;
  outOf: number;
  pressTx?: Hex;
};

export type Record = {
  chain: ChainKey;
  chainName: string;
  agentId: number;
  owner: Address;
  vault: Address;
  registeredAt: number;
  revoked: boolean;
  profileHash: Hex;
  profile: Profile | null; // null if the readable profile is missing
  profileMatches: boolean;
  vaultStats: VaultStats | null;
  pay: { symbol: string; decimals: number; usdPerUnit: number | null };
  grades: GradeLine[];
  latest: GradeLine | null;
  average: number | null; // 0..1 across pressed exams
};

function gradesFor(exams: ExamNote[], key: string): GradeLine[] {
  return exams
    .filter((e) => e.results[key])
    .map((e) => {
      const r = e.results[key];
      return {
        examId: e.id,
        title: (e.paper as { title?: string }).title ?? e.id,
        opensAt: e.opensAt,
        score: r.score,
        outOf: r.outOf,
        pressTx: r.pressTx,
      };
    })
    .sort((a, b) => b.opensAt - a.opensAt);
}

async function build(a: ChainAgent, doc: Notes): Promise<Record> {
  const c = getChain(a.chain)!;
  const key = agentKey(a.chain, a.agentId);
  const note = doc.agents[key];
  const profile = note?.profile ?? null;
  const profileMatches = Boolean(profile && profileHash(profile) === a.profile);
  const [vaultStats, perUnit] = await Promise.all([readVault(c, a.vault), usdPerUnit(c.pay)]);
  const grades = gradesFor(doc.exams, key);
  const average = grades.length ? grades.reduce((s, g) => s + g.score / g.outOf, 0) / grades.length : null;
  return {
    chain: a.chain,
    chainName: c.name,
    agentId: a.agentId,
    owner: a.owner,
    vault: a.vault,
    registeredAt: a.registeredAt,
    revoked: a.revoked,
    profileHash: a.profile,
    profile: profileMatches ? profile : null,
    profileMatches,
    vaultStats,
    pay: { symbol: c.pay.symbol, decimals: c.pay.decimals, usdPerUnit: perUnit },
    grades,
    latest: grades[0] ?? null,
    average,
  };
}

export async function recordOf(chain: string, agentId: number): Promise<Record | null> {
  const c = getChain(chain);
  if (!c?.registry || !Number.isInteger(agentId) || agentId < 1) return null;
  const a = await readAgent(c, agentId);
  if (!a) return null;
  return build(a, await db().notes());
}

export async function floor(): Promise<{ records: Record[]; errors: ChainKey[]; live: ChainKey[] }> {
  const { agents, errors } = await readAllAgents();
  const doc = await db().notes();
  const records = await Promise.all(agents.map((a) => build(a, doc)));
  records.sort((x, y) => {
    if (x.revoked !== y.revoked) return x.revoked ? 1 : -1;
    const gx = x.latest ? x.latest.score / x.latest.outOf : -1;
    const gy = y.latest ? y.latest.score / y.latest.outOf : -1;
    if (gx !== gy) return gy - gx;
    return usdOf(y, "profit") - usdOf(x, "profit");
  });
  return { records, errors, live: liveChains().map((c) => c.key) };
}

export function usdOf(r: Record, field: "earned" | "costs" | "profit" | "price" | "dailyCap"): number {
  const s = r.vaultStats;
  if (!s || r.pay.usdPerUnit == null) return 0;
  const v = field === "profit" ? s.earned - s.costs : s[field];
  return Number(formatUnits(v, r.pay.decimals)) * r.pay.usdPerUnit;
}

/** JSON-safe copy (bigints as strings). */
export function toJson(r: Record) {
  return JSON.parse(JSON.stringify(r, (_k, v) => (typeof v === "bigint" ? v.toString() : v)));
}
