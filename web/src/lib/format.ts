import { formatUnits } from "viem";

export function units(v: bigint, decimals: number, max = 4): string {
  const s = formatUnits(v, decimals);
  const [i, f = ""] = s.split(".");
  const frac = f.slice(0, max).replace(/0+$/, "");
  const int = Number(i).toLocaleString("en-US");
  return frac ? `${int}.${frac}` : int;
}

export function usd(n: number, digits = 2): string {
  if (!Number.isFinite(n)) return "—";
  if (n !== 0 && Math.abs(n) < 0.01) return `$${n.toFixed(4)}`;
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

export function short(a: string, head = 6, tail = 4): string {
  if (!a) return "";
  return a.length <= head + tail + 1 ? a : `${a.slice(0, head)}…${a.slice(-tail)}`;
}

export function dateUtc(ts: number): string {
  return new Date(ts * 1000).toLocaleString("en-GB", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }) + " UTC";
}

export function dayUtc(ts: number): string {
  return new Date(ts * 1000).toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
}

/** Serial number in the style of a registry certificate: INK-RH-000012 */
export function serial(chain: string, id: number): string {
  const code = chain === "robinhood" ? "RH" : chain === "elysium" ? "EL" : chain === "base" ? "BS" : "LC";
  return `INK-${code}-${String(id).padStart(6, "0")}`;
}

/** The current time in unix seconds (pages read it once per request). */
export function unixNow(): number {
  return Math.floor(Date.now() / 1000);
}
