import { ensureNextExam, runOpenExams, type DutyLog } from "@/lib/exam/engine";
import { json } from "@/lib/guard";

export const maxDuration = 300;

/** Scheduled duty: set and commit the next paper, sit and grade any exam that has opened. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  // production always needs the secret: without one set, nobody may run the duty ("Bearer undefined" must not pass)
  if (process.env.NODE_ENV === "production" || secret) {
    if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return json({ error: "unauthorized" }, 401);
  }
  const log: DutyLog = [];
  let ok = true;
  // grading first: a failure to set next week's paper must never hold up this week's grades
  for (const [name, step] of [
    ["grade", runOpenExams],
    ["set", ensureNextExam],
  ] as const) {
    try {
      await step(log);
    } catch (e) {
      ok = false;
      log.push(`${name} failed: ${(e as Error).message.slice(0, 200)}`);
    }
  }
  return json({ ok, log }, ok ? 200 : 500);
}
