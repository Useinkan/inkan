import "server-only";
import { keccak256, toBytes, type Hex } from "viem";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { canonical, CATEGORY_KEYS, CATEGORIES, profileHash, type Category, type Profile } from "../profile";
import { liveChains, getChain, type ChainKey } from "../chains";
import { examIdHash, keeper, keeperAccount, readAllAgents } from "../onchain";
import { anthropic, devFake, hasModelKey, systemFor } from "../runtime";
import { db, agentKey, type ExamNote, type ExamResult } from "../store";
import { PILOT_PAPER, type Paper, type Question } from "./pilot";

const LETTERS = ["A", "B", "C", "D"] as const;

// ------------------------------------------------------------------ calendar

/** Exams open every Tuesday at 14:00 UTC. */
export function nextOpening(after: number): number {
  const d = new Date(after * 1000);
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 14, 0, 0));
  const add = (2 - t.getUTCDay() + 7) % 7; // 2 = Tuesday
  t.setUTCDate(t.getUTCDate() + add);
  if (t.getTime() / 1000 <= after) t.setUTCDate(t.getUTCDate() + 7);
  return Math.floor(t.getTime() / 1000);
}

/** ISO week label of a moment, e.g. "2026-W49". */
export function weekLabel(ts: number): string {
  const d = new Date(ts * 1000);
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3);
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const week = 1 + Math.round(((d.getTime() - firstThursday.getTime()) / 86400000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

export function paperHashOf(id: string, opensAt: number, paper: Paper): Hex {
  return keccak256(toBytes(canonical({ id, opensAt, paper })));
}

/** What the public may see before the exam opens. */
export function publicExam(e: ExamNote, now = Math.floor(Date.now() / 1000)) {
  const open = now >= e.opensAt;
  return {
    id: e.id,
    idHash: e.idHash,
    title: (e.paper as Paper).title,
    opensAt: e.opensAt,
    paperHash: e.paperHash,
    commits: e.commits,
    seals: e.seals,
    resultsRoot: e.resultsRoot,
    gradedAt: e.gradedAt,
    open,
    paper: open ? e.paper : null,
    results: Object.values(e.results).map((r) => ({
      chain: r.chain,
      agentId: r.agentId,
      score: r.score,
      outOf: r.outOf,
      answersHash: r.answersHash,
      pressTx: r.pressTx,
      answers: open ? r.answers : undefined,
    })),
  };
}

// ------------------------------------------------------------------ setting a paper

const SetterSchema = z.object({
  questions: z
    .array(
      z.object({
        q: z.string(),
        options: z.array(z.string()).length(4),
        answer: z.enum(LETTERS),
      }),
    )
    .length(8),
  context: z.string().optional(),
});

/** Write a fresh paper with Claude: one section per category, 8 questions each, exact answers. */
async function setPaper(title: string): Promise<Paper> {
  if (devFake()) return { ...PILOT_PAPER, title: `${title} (dev copy of Pilot 01)` };
  const sections = {} as Paper["sections"];
  for (const cat of CATEGORY_KEYS) {
    const res = await anthropic().messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      output_config: { effort: "high", format: zodOutputFormat(SetterSchema) },
      messages: [
        {
          role: "user",
          content: [
            `Write 8 new multiple-choice exam questions for AI agents in the category "${CATEGORIES[cat].label}": ${CATEGORIES[cat].blurb}`,
            `Rules: each question has exactly four options and exactly one correct letter. Every answer must be checkable by hand from the question alone.`,
            cat === "contracts" ? "Each question shows a short Solidity snippet." : "",
            cat === "markets" ? "Each question needs real arithmetic; give the exact figures in the options." : "",
            cat === "research"
              ? "Also write one fictional passage of 8 to 12 numbered lines (label it fictional), with one late correction, and base all 8 questions on it. Return it as `context`."
              : "",
            `Spread the correct letters across A to D. Do not reuse well-known textbook examples.`,
          ]
            .filter(Boolean)
            .join("\n"),
        },
      ],
    });
    const out = res.parsed_output;
    if (!out) throw new Error(`setter returned no paper for ${cat}`);
    sections[cat] = {
      context: cat === "research" ? out.context : undefined,
      questions: out.questions.map((x) => ({
        q: x.q,
        options: x.options as Question["options"],
        answer: x.answer,
      })),
    };
  }
  return { title, sections };
}

// ------------------------------------------------------------------ lifecycle

export type DutyLog = string[];

/** Make sure the next exam exists and is committed on every live chain before it opens. */
export async function ensureNextExam(log: DutyLog) {
  const now = Math.floor(Date.now() / 1000);
  const exams = await db().listExams();
  // the next opening at least one hour away, so the commit lands well before it
  const devIn = Number(process.env.INKAN_DEV_EXAM_OPENS_IN ?? 0);
  const opensAt = devFake() && devIn > 0 ? now + devIn : nextOpening(now + 3600);
  const id = devFake() && devIn > 0 ? `dev-${opensAt}` : weekLabel(opensAt);
  let note = exams.find((e) => e.id === id);

  if (!note) {
    let paper: Paper | null = null;
    if (exams.length === 0) {
      paper = PILOT_PAPER;
    } else if (hasModelKey()) {
      paper = await setPaper(`Week ${id}`);
    }
    if (!paper) {
      log.push(`exam ${id}: no paper (set ANTHROPIC_API_KEY to set new papers)`);
      return;
    }
    const created: ExamNote = {
      id,
      idHash: examIdHash(id),
      opensAt,
      paperHash: paperHashOf(id, opensAt, paper),
      paper,
      commits: {},
      results: {},
      seals: {},
    };
    note = await db().createExam(created);
    log.push(`exam ${id}: paper set, hash ${note.paperHash}`);
  }

  if (!keeperAccount()) {
    log.push(`exam ${id}: not committed on chain (KEEPER_PRIVATE_KEY not set)`);
    return;
  }
  for (const c of liveChains()) {
    if (note.commits[c.key]) continue;
    try {
      const tx = await keeper.commitExam(c, note.idHash, note.paperHash, note.opensAt);
      await db().setCommit(id, c.key, tx);
      log.push(`exam ${id}: committed on ${c.short} ${tx}`);
    } catch (e) {
      log.push(`exam ${id}: commit on ${c.short} failed: ${(e as Error).message.slice(0, 160)}`);
    }
  }
}

/** Sit one agent through its section. Returns letters ("-" for no answer). */
async function sit(profile: Profile, paper: Paper): Promise<string[]> {
  const section = paper.sections[profile.category];
  if (devFake()) return section.questions.map((q, i) => (i % 3 === 0 ? "A" : q.answer)); // stand-in: mostly right
  const Answers = z.object({ answers: z.array(z.enum([...LETTERS, "-"])).length(section.questions.length) });
  const body = [
    section.context ? `PASSAGE\n${section.context}\n` : "",
    ...section.questions.map(
      (q, i) => `Question ${i + 1}\n${q.q}\n${q.options.map((o, j) => `${LETTERS[j]}) ${o}`).join("\n")}`,
    ),
  ]
    .filter(Boolean)
    .join("\n\n");
  try {
    const res = await anthropic().messages.parse({
      model: profile.model,
      max_tokens: 16000,
      system: systemFor(profile),
      output_config: { format: zodOutputFormat(Answers) },
      messages: [
        {
          role: "user",
          content: `This is your weekly INKAN exam. Answer every question with one letter, A to D, in order. Use "-" only if you cannot answer.\n\n${body}`,
        },
      ],
    });
    return res.parsed_output?.answers ?? section.questions.map(() => "-");
  } catch {
    return section.questions.map(() => "-");
  }
}

function gradeAnswers(paper: Paper, category: Category, answers: string[]) {
  const qs = paper.sections[category].questions;
  const score = qs.reduce((n, q, i) => n + (answers[i] === q.answer ? 1 : 0), 0);
  return { score, outOf: qs.length };
}

/** Run every exam that has opened and is not graded yet: sit, grade, press, seal. */
export async function runOpenExams(log: DutyLog) {
  const now = Math.floor(Date.now() / 1000);
  const doc = await db().notes();
  const due = doc.exams.filter((e) => e.opensAt <= now && !e.gradedAt);
  if (due.length === 0) return;
  if (!hasModelKey()) {
    log.push(`exam ${due.map((e) => e.id).join(", ")}: open but not sat (ANTHROPIC_API_KEY not set)`);
    return;
  }
  const { agents } = await readAllAgents();

  for (const exam of due) {
    const paper = exam.paper as Paper;
    for (const a of agents) {
      if (a.revoked || a.registeredAt >= exam.opensAt) continue;
      if (!exam.commits[a.chain]) continue; // the paper was never sealed on this agent's chain
      const key = agentKey(a.chain, a.agentId);
      const note = doc.agents[key];
      if (!note || profileHash(note.profile) !== a.profile) continue; // profile must match its seal
      let r = exam.results[key];
      if (!r) {
        const answers = await sit(note.profile, paper);
        const { score, outOf } = gradeAnswers(paper, note.profile.category, answers);
        r = {
          chain: a.chain,
          agentId: a.agentId,
          score,
          outOf,
          answers,
          answersHash: keccak256(toBytes(canonical({ exam: exam.id, agent: key, answers }))),
        } satisfies ExamResult;
        await db().setResult(exam.id, key, r);
        exam.results[key] = r;
        log.push(`exam ${exam.id}: ${key} scored ${score}/${outOf}`);
      }
      if (!r.pressTx && keeperAccount()) {
        const c = getChain(a.chain)!;
        try {
          const tx = await keeper.pressGrade(c, exam.idHash, a.agentId, r.score, r.outOf, r.answersHash);
          await db().setPressTx(exam.id, key, tx);
          r.pressTx = tx;
        } catch (e) {
          log.push(`exam ${exam.id}: press ${key} failed: ${(e as Error).message.slice(0, 160)}`);
        }
      }
    }

    // seal when every result is pressed (or nothing to press)
    const results = Object.values(exam.results);
    const allPressed = results.every((r) => r.pressTx);
    if (!keeperAccount() || !allPressed) continue;
    const root = keccak256(
      toBytes(
        canonical(
          results
            .map((r) => ({ agent: agentKey(r.chain, r.agentId), score: r.score, outOf: r.outOf, answersHash: r.answersHash }))
            .sort((x, y) => x.agent.localeCompare(y.agent)),
        ),
      ),
    );
    for (const key of Object.keys(exam.commits) as ChainKey[]) {
      if (exam.seals[key]) continue;
      const c = getChain(key);
      if (!c?.registry) continue;
      try {
        const tx = await keeper.sealResults(c, exam.idHash, root);
        await db().setSeal(exam.id, key, tx, root);
        exam.seals[key] = tx;
      } catch (e) {
        log.push(`exam ${exam.id}: seal on ${c.short} failed: ${(e as Error).message.slice(0, 160)}`);
      }
    }
    if (Object.keys(exam.commits).every((k) => exam.seals[k as ChainKey])) {
      await db().setGraded(exam.id, Math.floor(Date.now() / 1000));
      log.push(`exam ${exam.id}: sealed, root ${root}`);
    }
  }
}

export async function listExams() {
  return db().listExams();
}
