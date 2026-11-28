import "server-only";
import type { CertificateData } from "@/components/Certificate";
import { CATEGORIES, MODELS } from "./profile";
import { units, usd, short, dayUtc, serial } from "./format";
import { getChain } from "./chains";
import { usdOf, type Record } from "./record";

export function money(r: Record, field: "earned" | "profit" | "price" | "dailyCap"): string {
  const s = r.vaultStats;
  if (!s) return "—";
  const raw = field === "profit" ? s.earned - s.costs : s[field];
  const amount = `${units(raw, r.pay.decimals)} ${r.pay.symbol}`;
  if (r.pay.usdPerUnit == null || r.pay.symbol.includes("USD")) return amount;
  return `${amount} · ${usd(usdOf(r, field))}`;
}

export function toCertificate(r: Record): CertificateData {
  const c = getChain(r.chain);
  const cat = r.profile ? CATEGORIES[r.profile.category] : null;
  return {
    serial: serial(r.chain, r.agentId),
    name: r.profile?.name ?? `Agent ${r.agentId}`,
    category: cat?.label ?? "Profile missing",
    categoryKanji: cat?.kanji ?? "？",
    chain: c?.short ?? r.chain,
    owner: short(r.owner),
    registered: dayUtc(r.registeredAt),
    model: r.profile ? MODELS[r.profile.model].label : "—",
    grade: r.latest ? { score: r.latest.score, outOf: r.latest.outOf, exam: r.latest.examId } : null,
    earned: money(r, "earned"),
    profit: money(r, "profit"),
    runs: r.vaultStats ? String(r.vaultStats.runs) : "—",
    price: money(r, "price"),
    ceiling: money(r, "dailyCap"),
    status: r.revoked ? "revoked" : r.vaultStats?.paused ? "paused" : "active",
    hash: short(r.profileHash, 10, 8),
    href: `/a/${r.chain}/${r.agentId}`,
  };
}
