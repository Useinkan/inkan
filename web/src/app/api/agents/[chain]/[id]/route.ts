import { recordOf, toJson } from "@/lib/record";
import { json } from "@/lib/guard";

export async function GET(_req: Request, ctx: { params: Promise<{ chain: string; id: string }> }) {
  const { chain, id } = await ctx.params;
  const r = await recordOf(chain, Number(id));
  if (!r) return json({ error: "No such seal." }, 404);
  return json(toJson(r));
}
