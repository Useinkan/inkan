import { randomUUID } from "node:crypto";
import { profileHash, validateProfileInput } from "@/lib/profile";
import { db } from "@/lib/store";
import { allow, json } from "@/lib/guard";

/** Step 1 of registering: fix the readable profile and return the hash the wallet will seal. */
export async function POST(req: Request) {
  if (!allow(req, "draft", 10)) return json({ error: "Too many drafts, wait a minute." }, 429);
  const body = await req.json().catch(() => ({}));
  const v = validateProfileInput(body);
  if (!v.ok) return json({ error: v.error }, 400);
  const id = randomUUID();
  const hash = profileHash(v.profile);
  await db().pruneDrafts(86_400_000); // drafts older than a day are dropped
  await db().putDraft({ id, profile: v.profile, hash, createdAt: Date.now() });
  return json({ draftId: id, profile: v.profile, hash });
}
