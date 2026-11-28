import { CHAINS } from "@/lib/chains";
import { keeperAccount } from "@/lib/onchain";
import { hasModelKey, FEE_BPS, worstCaseUsd } from "@/lib/runtime";
import { MODELS, type ModelId } from "@/lib/profile";
import { usdPerUnit } from "@/lib/prices";
import { json } from "@/lib/guard";

/** What is switched on right now. Forms read this before asking anyone to pay or sign. */
export async function GET() {
  const keeper = keeperAccount();
  const chains = await Promise.all(
    CHAINS.map(async (c) => ({
      key: c.key,
      name: c.name,
      live: Boolean(c.registry),
      registry: c.registry,
      pay: c.pay.symbol,
      usdPerUnit: await usdPerUnit(c.pay),
    })),
  );
  return json({
    runs: hasModelKey() && Boolean(keeper),
    exams: hasModelKey(),
    keeper: keeper?.address ?? null,
    feeBps: FEE_BPS,
    worstCaseUsd: Object.fromEntries(Object.keys(MODELS).map((m) => [m, worstCaseUsd(m as ModelId)])),
    chains,
  });
}
