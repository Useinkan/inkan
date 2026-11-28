import { getChain } from "@/lib/chains";
import { vaultAbi } from "@/lib/abi";
import { keeper, keeperAccount, publicClient, readAgent, readCall } from "@/lib/onchain";
import { profileHash } from "@/lib/profile";
import { usdPerUnit, usdToUnits } from "@/lib/prices";
import { hasModelKey, runAgent } from "@/lib/runtime";
import { db, agentKey, type RunNote } from "@/lib/store";
import { allow, isHex32, json } from "@/lib/guard";
import { publicRun } from "@/lib/runs";

export const maxDuration = 300;

const HELD = 1;

/**
 * A paid call. The customer has already paid the agent's vault with `callId`.
 * We check the payment on chain, run the agent, then settle the run's real cost
 * (capped by the payment and the vault's daily ceiling) or refund it if the run failed.
 */
export async function POST(req: Request) {
  if (!allow(req, "run", 12)) return json({ error: "Too many runs, wait a minute." }, 429);
  const { chain, agentId, callId, input } = await req.json().catch(() => ({}));
  const c = getChain(String(chain));
  if (!c?.registry) return json({ error: "That chain is not live yet." }, 400);
  if (!isHex32(callId)) return json({ error: "Bad call id." }, 400);
  const text = typeof input === "string" ? input.trim() : "";
  if (text.length < 2 || text.length > 8000) return json({ error: "Write a request of 2 to 8,000 characters." }, 400);
  if (!hasModelKey() || !keeperAccount()) return json({ error: "Runs are not live yet." }, 503);

  const id = Number(agentId);
  const a = await readAgent(c, id);
  if (!a) return json({ error: "No such seal." }, 404);
  const key = agentKey(c.key, id);
  const note = await db().getAgent(key);
  if (!note || profileHash(note.profile) !== a.profile) return json({ error: "This agent's profile does not match its seal." }, 409);

  const existing = await db().getRun(callId);
  if (existing) return json(publicRun(existing));

  const call = await readCall(c, a.vault, callId);
  if (call.status !== HELD) return json({ error: "No held payment for this call id." }, 402);

  // claim the call id once
  const claimed = await db().claimRun({
    callId,
    chain: c.key,
    agentId: id,
    payer: call.payer,
    amount: call.amount.toString(),
    status: "running",
    createdAt: Date.now(),
  } satisfies RunNote);
  if (!claimed) return json({ error: "This call is already running." }, 409);

  const finish = (patch: Partial<RunNote>) => db().patchRun(callId, { ...patch, finishedAt: Date.now() });

  // room left under today's ceiling
  const pc = publicClient(c);
  const [cap, costDay, costToday] = await Promise.all([
    pc.readContract({ address: a.vault, abi: vaultAbi, functionName: "dailyCap" }),
    pc.readContract({ address: a.vault, abi: vaultAbi, functionName: "costDay" }),
    pc.readContract({ address: a.vault, abi: vaultAbi, functionName: "costToday" }),
  ]);
  const today = BigInt(Math.floor(Date.now() / 86_400_000));
  const spent = costDay === today ? costToday : 0n;
  const room = cap > spent ? cap - spent : 0n;
  const perUnit = await usdPerUnit(c.pay);

  if (a.revoked || room === 0n || perUnit == null) {
    const reason = a.revoked ? "The seal was revoked." : room === 0n ? "The agent's daily ceiling is used up." : "No price for the pay token right now.";
    try {
      const tx = await keeper.refund(c, a.vault, callId);
      return json(publicRun(await finish({ status: "refunded", refundTx: tx, error: reason })));
    } catch (e) {
      return json(publicRun(await finish({ status: "failed", error: `${reason} Refund failed: ${(e as Error).message.slice(0, 120)}` })));
    }
  }

  try {
    const out = await runAgent(note.profile, text);
    let cost = usdToUnits(out.costUsd, perUnit, c.pay.decimals);
    if (cost > call.amount) cost = call.amount;
    if (cost > room) cost = room;
    const tx = await keeper.settle(c, a.vault, callId, cost);
    return json(
      publicRun(
        await finish({
          status: "settled",
          output: out.refused ? "The model declined this request." : out.text,
          model: out.model,
          inputTokens: out.inputTokens,
          outputTokens: out.outputTokens,
          cost: cost.toString(),
          settleTx: tx,
        }),
      ),
    );
  } catch (e) {
    const msg = (e as Error).message.slice(0, 200);
    try {
      const tx = await keeper.refund(c, a.vault, callId);
      return json(publicRun(await finish({ status: "refunded", refundTx: tx, error: msg })), 502);
    } catch {
      return json(publicRun(await finish({ status: "failed", error: msg })), 502);
    }
  }
}
