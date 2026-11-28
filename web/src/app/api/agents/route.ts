import { floor, toJson } from "@/lib/record";
import { json } from "@/lib/guard";

export async function GET() {
  const f = await floor();
  return json({ live: f.live, errors: f.errors, agents: f.records.map(toJson) });
}
