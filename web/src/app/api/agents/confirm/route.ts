import { getChain } from "@/lib/chains";
import { registrationFromTx } from "@/lib/onchain";
import { db } from "@/lib/store";
import { allow, isHex32, json } from "@/lib/guard";

/** Step 2: after the wallet's register() lands, tie the readable profile to the seal it created. */
export async function POST(req: Request) {
  if (!allow(req, "confirm", 20)) return json({ error: "Too many requests." }, 429);
  const { chain, txHash, draftId } = await req.json().catch(() => ({}));
  const c = getChain(String(chain));
  if (!c?.registry) return json({ error: "That chain is not live yet." }, 400);
  if (!isHex32(txHash)) return json({ error: "Bad transaction hash." }, 400);

  const draft = await db().takeDraft(String(draftId));
  if (!draft) return json({ error: "Draft not found or expired. Start again." }, 404);

  const reg = await registrationFromTx(c, txHash).catch(() => null);
  if (!reg) return json({ error: "No INKAN registration found in that transaction." }, 400);
  if (reg.profile.toLowerCase() !== draft.hash.toLowerCase())
    return json({ error: "The sealed hash does not match this draft." }, 400);
  if (reg.owner.toLowerCase() !== draft.profile.maker)
    return json({ error: "The seal belongs to a different wallet than the draft." }, 400);

  await db().putAgent({
    chain: c.key,
    agentId: reg.agentId,
    vault: reg.vault,
    profile: draft.profile,
    hash: draft.hash,
    txHash,
    noted: Date.now(),
  });
  await db().deleteDraft(draft.id);
  return json({ chain: c.key, agentId: reg.agentId, vault: reg.vault });
}
