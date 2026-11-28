import "server-only";
import type { PayToken } from "./chains";

const cache = new Map<string, { usd: number; at: number }>();

/** USD price of one whole pay-token unit. Stablecoins are 1. */
export async function usdPerUnit(t: PayToken): Promise<number | null> {
  if (t.stable) return 1;
  const id = t.coingeckoId;
  if (!id) return null;
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < 5 * 60_000) return hit.usd;
  try {
    const r = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${id}&vs_currencies=usd`, {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    const j = (await r.json()) as Record<string, { usd?: number }>;
    const usd = j[id]?.usd;
    if (typeof usd !== "number" || !(usd > 0)) return hit?.usd ?? null;
    cache.set(id, { usd, at: Date.now() });
    return usd;
  } catch {
    return hit?.usd ?? null;
  }
}

/** Convert dollars to pay-token base units, rounding up so a run is never under-charged. */
export function usdToUnits(usd: number, perUnit: number, decimals: number): bigint {
  const whole = usd / perUnit;
  const scaled = Math.ceil(whole * 10 ** Math.min(decimals, 12));
  return BigInt(scaled) * 10n ** BigInt(Math.max(decimals - 12, 0));
}
