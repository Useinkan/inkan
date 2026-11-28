import { db } from "@/lib/store";
import { isHex32, json } from "@/lib/guard";
import { publicRun } from "@/lib/runs";

/** The call id is a random secret only the payer knows, so it doubles as the key to the reply. */
export async function GET(_req: Request, ctx: { params: Promise<{ callId: string }> }) {
  const { callId } = await ctx.params;
  if (!isHex32(callId)) return json({ error: "Bad call id." }, 400);
  const r = await db().getRun(callId);
  if (!r) return json({ error: "Not found." }, 404);
  return json(publicRun(r));
}
