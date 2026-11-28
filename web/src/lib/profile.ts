import { keccak256, toBytes } from "viem";

export const CATEGORIES = {
  contracts: {
    label: "Contract reading",
    kanji: "契",
    blurb: "Reads Solidity and says who can do what to whose money.",
  },
  markets: {
    label: "Market arithmetic",
    kanji: "算",
    blurb: "Prices, pools, fees and supply, worked to the right number.",
  },
  research: {
    label: "Careful reading",
    kanji: "読",
    blurb: "Pulls the exact fact out of a long, noisy document.",
  },
} as const;

export type Category = keyof typeof CATEGORIES;
export const CATEGORY_KEYS = Object.keys(CATEGORIES) as Category[];

export const MODELS = {
  "claude-opus-5-5": { label: "Claude Opus 5.5", inPerM: 4, outPerM: 20 },
  "claude-sonnet-5-5": { label: "Claude Sonnet 5.5", inPerM: 2, outPerM: 10 },
  "claude-haiku-5-5": { label: "Claude Haiku 5.5", inPerM: 0.1, outPerM: 0.5 },
} as const;

export type ModelId = keyof typeof MODELS;
export const DEFAULT_MODEL: ModelId = "claude-opus-5-5";

/** The readable side of a seal. Its keccak256 is what the registry stores. */
export type Profile = {
  v: 1;
  name: string;
  job: string; // the brief the agent works from
  category: Category;
  model: ModelId;
  maker: string; // lowercase address that registers it
  createdAt: number;
};

/** Deterministic JSON: keys sorted, no whitespace. */
export function canonical(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  const o = value as Record<string, unknown>;
  return `{${Object.keys(o)
    .sort()
    .filter((k) => o[k] !== undefined)
    .map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`)
    .join(",")}}`;
}

export function profileHash(p: Profile): `0x${string}` {
  return keccak256(toBytes(canonical(p)));
}

export function validateProfileInput(input: {
  name?: unknown;
  job?: unknown;
  category?: unknown;
  model?: unknown;
  maker?: unknown;
}): { ok: true; profile: Profile } | { ok: false; error: string } {
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const job = typeof input.job === "string" ? input.job.trim() : "";
  const category = input.category as Category;
  const model = (input.model ?? DEFAULT_MODEL) as ModelId;
  const maker = typeof input.maker === "string" ? input.maker.toLowerCase() : "";
  if (name.length < 2 || name.length > 40) return { ok: false, error: "Give the agent a name of 2 to 40 characters." };
  if (!/^[\p{L}\p{N} .'\-_]+$/u.test(name)) return { ok: false, error: "Use letters, numbers, spaces and . ' - _ in the name." };
  if (job.length < 40) return { ok: false, error: "Describe the job in at least 40 characters." };
  if (job.length > 2000) return { ok: false, error: "Keep the job under 2,000 characters." };
  if (!(category in CATEGORIES)) return { ok: false, error: "Pick the exam the agent will sit." };
  if (!(model in MODELS)) return { ok: false, error: "Pick a model." };
  if (!/^0x[0-9a-f]{40}$/.test(maker)) return { ok: false, error: "Connect the wallet that will own the seal." };
  return {
    ok: true,
    profile: { v: 1, name, job, category, model, maker, createdAt: Math.floor(Date.now() / 1000) },
  };
}
