import { publicExam, paperHashOf } from "@/lib/exam/engine";
import { db } from "@/lib/store";
import { json } from "@/lib/guard";
import type { Paper } from "@/lib/exam/pilot";

/** After an exam opens, the full paper is published so anyone can recompute its hash and re-grade. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const e = await db().getExam(id);
  if (!e) return json({ error: "No such exam." }, 404);
  const pub = publicExam(e);
  return json({
    ...pub,
    hashRecipe: "keccak256(utf8(canonicalJSON({ id, opensAt, paper })))  // keys sorted, no whitespace",
    recomputed: pub.open ? paperHashOf(e.id, e.opensAt, e.paper as Paper) : undefined,
  });
}
