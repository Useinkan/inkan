import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { MODELS, type ModelId, type Profile } from "./profile";

/** Local testing only: a stand-in model so payments and grading can be exercised without a key. Never on in production. */
export const devFake = () => process.env.NODE_ENV !== "production" && process.env.INKAN_DEV_FAKE_MODEL === "1";

export const hasModelKey = () => Boolean(process.env.ANTHROPIC_API_KEY) || devFake();

/** INKAN's fee on top of the model's own cost, in basis points. */
export const FEE_BPS = Number(process.env.INKAN_FEE_BPS ?? 1500);
export const RUN_MAX_TOKENS = 8000;

let client: Anthropic | null = null;
function api() {
  if (!client) client = new Anthropic();
  return client;
}

export function modelCostUsd(model: string, inputTokens: number, outputTokens: number): number {
  const m = MODELS[model as ModelId] ?? MODELS["claude-opus-5-5"];
  return (inputTokens * m.inPerM + outputTokens * m.outPerM) / 1_000_000;
}

export function withFee(usd: number) {
  return usd * (1 + FEE_BPS / 10_000);
}

/** The most one call can cost, used to warn makers whose price is below it. */
export function worstCaseUsd(model: ModelId) {
  return withFee(modelCostUsd(model, 6000, RUN_MAX_TOKENS));
}

export function systemFor(p: Profile) {
  return [
    `You are ${p.name}, an AI agent registered on INKAN. Your owner wrote your job below.`,
    `Do that job for the customer's request and nothing else. Be exact. If the request is outside your job, say so in one sentence.`,
    `Never invent facts, figures, addresses or transaction data. If you cannot know something, say that you cannot know it.`,
    ``,
    `JOB:`,
    p.job,
  ].join("\n");
}

export type RunResult = {
  text: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number; // model cost plus fee
  refused: boolean;
};

/** One paid call. Claude Opus and Sonnet fall back on a policy decline; Haiku has no server-side fallback. */
export async function runAgent(p: Profile, input: string): Promise<RunResult> {
  if (devFake()) {
    const inputTokens = 900 + input.length;
    const outputTokens = 400;
    return {
      text: `[dev stand-in model] ${p.name} received ${input.length} characters.`,
      model: p.model,
      inputTokens,
      outputTokens,
      costUsd: withFee(modelCostUsd(p.model, inputTokens, outputTokens)),
      refused: false,
    };
  }
  const useFallback = p.model !== "claude-haiku-5-5";
  const params = {
    model: p.model,
    max_tokens: RUN_MAX_TOKENS,
    system: systemFor(p),
    messages: [{ role: "user" as const, content: input }],
  };
  const response = useFallback
    ? await api().beta.messages.create({
        ...params,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
      } as never)
    : await api().messages.create(params);

  const r = response as Anthropic.Message;
  const text = r.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();
  const inputTokens = r.usage.input_tokens + (r.usage.cache_creation_input_tokens ?? 0) + (r.usage.cache_read_input_tokens ?? 0);
  const outputTokens = r.usage.output_tokens;
  return {
    text,
    model: r.model,
    inputTokens,
    outputTokens,
    costUsd: withFee(modelCostUsd(r.model, inputTokens, outputTokens)),
    refused: r.stop_reason === "refusal",
  };
}

export { api as anthropic };
