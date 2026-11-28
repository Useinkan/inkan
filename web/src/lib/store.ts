import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import postgres from "postgres";
import type { Profile } from "./profile";
import type { ChainKey } from "./chains";

/**
 * Off-chain notes that sit beside the chain record: the readable profile behind each seal hash,
 * run receipts, and exam papers. The chain stays the source of truth for money and grades;
 * everything here can be checked against a hash on chain.
 *
 * Two backends behind one set of small operations:
 *  - DATABASE_URL set  → Postgres (Supabase). Tables live in a private `inkan` schema that the
 *    Supabase REST API does not expose; every write is a single atomic statement.
 *  - otherwise         → one JSON file in .data/ (local development only; refused in production).
 */

export type Draft = { id: string; profile: Profile; hash: `0x${string}`; createdAt: number };

export type AgentNote = {
  chain: ChainKey;
  agentId: number;
  vault: `0x${string}`;
  profile: Profile;
  hash: `0x${string}`;
  txHash: `0x${string}`;
  noted: number;
};

export type RunNote = {
  callId: `0x${string}`;
  chain: ChainKey;
  agentId: number;
  payer: `0x${string}`;
  amount: string; // pay units
  cost?: string; // pay units, charged at settle
  model?: string;
  inputTokens?: number;
  outputTokens?: number;
  status: "running" | "settled" | "refunded" | "failed";
  output?: string;
  error?: string;
  settleTx?: `0x${string}`;
  refundTx?: `0x${string}`;
  createdAt: number;
  finishedAt?: number;
};

export type ExamResult = {
  chain: ChainKey;
  agentId: number;
  score: number;
  outOf: number;
  answers: string[];
  answersHash: `0x${string}`;
  pressTx?: `0x${string}`;
  error?: string;
};

export type ExamNote = {
  id: string; // e.g. "2026-W49"
  idHash: `0x${string}`;
  opensAt: number; // unix seconds
  paperHash: `0x${string}`;
  paper: unknown; // the full paper, kept private until opensAt
  commits: Partial<Record<ChainKey, `0x${string}`>>;
  results: Record<string, ExamResult>; // key `${chain}:${agentId}`
  resultsRoot?: `0x${string}`;
  seals: Partial<Record<ChainKey, `0x${string}`>>;
  gradedAt?: number;
};

export const agentKey = (chain: ChainKey, agentId: number) => `${chain}:${agentId}`;

/** Everything a record or a page needs at once: all readable profiles and all exams. */
export type Notes = { agents: Record<string, AgentNote>; exams: ExamNote[] };

interface Store {
  putDraft(d: Draft): Promise<void>;
  takeDraft(id: string): Promise<Draft | null>; // read without deleting
  deleteDraft(id: string): Promise<void>;
  pruneDrafts(olderThanMs: number): Promise<void>;

  putAgent(a: AgentNote): Promise<void>;
  getAgent(key: string): Promise<AgentNote | null>;

  getRun(callId: string): Promise<RunNote | null>;
  /** Insert only if no run with this call id exists. True when this caller claimed it. */
  claimRun(r: RunNote): Promise<boolean>;
  patchRun(callId: string, patch: Partial<RunNote>): Promise<RunNote>;
  /** Newest runs first, for the live ticker. */
  recentRuns(limit: number): Promise<RunNote[]>;

  getExam(id: string): Promise<ExamNote | null>;
  listExams(): Promise<ExamNote[]>;
  /** Create the exam unless it exists; returns the stored one either way. */
  createExam(e: ExamNote): Promise<ExamNote>;
  setCommit(id: string, chain: ChainKey, tx: `0x${string}`): Promise<void>;
  setResult(id: string, key: string, r: ExamResult): Promise<void>;
  setPressTx(id: string, key: string, tx: `0x${string}`): Promise<void>;
  setSeal(id: string, chain: ChainKey, tx: `0x${string}`, root: `0x${string}`): Promise<void>;
  setGraded(id: string, at: number): Promise<void>;

  notes(): Promise<Notes>;
}

// ---------------------------------------------------------------- Postgres (Supabase)

function pgStore(url: string): Store {
  // transaction pooler friendly: no prepared statements
  const sql = postgres(url, { prepare: false, max: Number(process.env.DATABASE_POOL ?? 3), idle_timeout: 20, connect_timeout: 15, onnotice: () => {} });
  const j = (v: unknown) => sql.json(v as Parameters<typeof sql.json>[0]);
  let ready: Promise<unknown> | null = null;
  const schema = () =>
    (ready ??= sql
      .unsafe(
        `create schema if not exists inkan;
         create table if not exists inkan.drafts (id text primary key, data jsonb not null, created_at timestamptz not null default now());
         create table if not exists inkan.agents (key text primary key, data jsonb not null);
         create table if not exists inkan.runs (call_id text primary key, data jsonb not null, created_at timestamptz not null default now());
         create table if not exists inkan.exams (id text primary key, data jsonb not null, opens_at bigint not null);
         alter table inkan.drafts enable row level security;
         alter table inkan.agents enable row level security;
         alter table inkan.runs enable row level security;
         alter table inkan.exams enable row level security;`,
      )
      .catch((e) => {
        ready = null;
        throw e;
      }));

  const q = async <T>(fn: () => Promise<T>) => {
    await schema();
    return fn();
  };

  return {
    putDraft: (d) => q(async () => void (await sql`insert into inkan.drafts (id, data) values (${d.id}, ${j(d)}) on conflict (id) do update set data = excluded.data`)),
    takeDraft: (id) => q(async () => ((await sql`select data from inkan.drafts where id = ${id}`)[0]?.data as Draft) ?? null),
    deleteDraft: (id) => q(async () => void (await sql`delete from inkan.drafts where id = ${id}`)),
    pruneDrafts: (ms) => q(async () => void (await sql`delete from inkan.drafts where created_at < now() - ${`${Math.round(ms / 1000)} seconds`}::interval`)),

    putAgent: (a) => q(async () => void (await sql`insert into inkan.agents (key, data) values (${agentKey(a.chain, a.agentId)}, ${j(a)}) on conflict (key) do update set data = excluded.data`)),
    getAgent: (key) => q(async () => ((await sql`select data from inkan.agents where key = ${key}`)[0]?.data as AgentNote) ?? null),

    getRun: (id) => q(async () => ((await sql`select data from inkan.runs where call_id = ${id}`)[0]?.data as RunNote) ?? null),
    claimRun: (r) => q(async () => (await sql`insert into inkan.runs (call_id, data) values (${r.callId}, ${j(r)}) on conflict (call_id) do nothing returning call_id`).length === 1),
    patchRun: (id, patch) =>
      q(async () => (await sql`update inkan.runs set data = data || ${j(patch)} where call_id = ${id} returning data`)[0].data as RunNote),

    recentRuns: (n) => q(async () => (await sql`select data from inkan.runs order by created_at desc limit ${n}`).map((r) => r.data as RunNote)),
    getExam: (id) => q(async () => ((await sql`select data from inkan.exams where id = ${id}`)[0]?.data as ExamNote) ?? null),
    listExams: () => q(async () => (await sql`select data from inkan.exams order by opens_at desc`).map((r) => r.data as ExamNote)),
    createExam: (e) =>
      q(async () => {
        await sql`insert into inkan.exams (id, data, opens_at) values (${e.id}, ${j(e)}, ${e.opensAt}) on conflict (id) do nothing`;
        return (await sql`select data from inkan.exams where id = ${e.id}`)[0].data as ExamNote;
      }),
    setCommit: (id, chain, tx) => q(async () => void (await sql`update inkan.exams set data = jsonb_set(data, ${["commits", chain]}, ${j(tx)}) where id = ${id}`)),
    setResult: (id, key, r) => q(async () => void (await sql`update inkan.exams set data = jsonb_set(data, ${["results", key]}, ${j(r)}) where id = ${id}`)),
    setPressTx: (id, key, tx) =>
      q(async () => void (await sql`update inkan.exams set data = jsonb_set(data, ${["results", key, "pressTx"]}, ${j(tx)}) where id = ${id}`)),
    setSeal: (id, chain, tx, root) =>
      q(
        async () =>
          void (await sql`update inkan.exams set data = jsonb_set(jsonb_set(data, ${["seals", chain]}, ${j(tx)}), ${["resultsRoot"]}, ${j(root)}) where id = ${id}`),
      ),
    setGraded: (id, at) => q(async () => void (await sql`update inkan.exams set data = jsonb_set(data, ${["gradedAt"]}, ${j(at)}) where id = ${id}`)),

    notes: () =>
      q(async () => {
        const [agents, exams] = await Promise.all([sql`select key, data from inkan.agents`, sql`select data from inkan.exams order by opens_at desc`]);
        return {
          agents: Object.fromEntries(agents.map((r) => [r.key as string, r.data as AgentNote])),
          exams: exams.map((r) => r.data as ExamNote),
        };
      }),
  };
}

// ---------------------------------------------------------------- JSON file (local development)

type Doc = {
  drafts: Record<string, Draft>;
  agents: Record<string, AgentNote>;
  runs: Record<string, RunNote>;
  exams: Record<string, ExamNote>;
};

function fileStore(): Store {
  const FILE = path.join(process.cwd(), ".data", "inkan.json");
  const empty = (): Doc => ({ drafts: {}, agents: {}, runs: {}, exams: {} });
  let queue: Promise<unknown> = Promise.resolve();

  async function read(): Promise<Doc> {
    try {
      return { ...empty(), ...JSON.parse(await fs.readFile(FILE, "utf8")) };
    } catch {
      return empty();
    }
  }
  async function write(doc: Doc) {
    await fs.mkdir(path.dirname(FILE), { recursive: true });
    const tmp = `${FILE}.${process.pid}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(doc, null, 1));
    // Windows refuses a rename over a file another handle is reading; retry briefly
    for (let i = 0; ; i++) {
      try {
        await fs.rename(tmp, FILE);
        return;
      } catch (e) {
        const code = (e as NodeJS.ErrnoException).code;
        if ((code !== "EPERM" && code !== "EBUSY" && code !== "EACCES") || i >= 8) throw e;
        await new Promise((r) => setTimeout(r, 25 * (i + 1)));
      }
    }
  }
  const look = async <T>(fn: (d: Doc) => T) => {
    await queue;
    return fn(await read());
  };
  const change = <T>(fn: (d: Doc) => T): Promise<T> => {
    const next = queue.then(async () => {
      const doc = await read();
      const out = fn(doc);
      await write(doc);
      return out;
    });
    queue = next.catch(() => undefined);
    return next;
  };
  const exam = (d: Doc, id: string) => {
    const e = d.exams[id];
    if (!e) throw new Error(`no exam ${id}`);
    return e;
  };

  return {
    putDraft: (dr) => change((d) => void (d.drafts[dr.id] = dr)),
    takeDraft: (id) => look((d) => d.drafts[id] ?? null),
    deleteDraft: (id) => change((d) => void delete d.drafts[id]),
    pruneDrafts: (ms) =>
      change((d) => {
        const cutoff = Date.now() - ms;
        for (const [k, x] of Object.entries(d.drafts)) if (x.createdAt < cutoff) delete d.drafts[k];
      }),

    putAgent: (a) => change((d) => void (d.agents[agentKey(a.chain, a.agentId)] = a)),
    getAgent: (key) => look((d) => d.agents[key] ?? null),

    getRun: (id) => look((d) => d.runs[id] ?? null),
    claimRun: (r) =>
      change((d) => {
        if (d.runs[r.callId]) return false;
        d.runs[r.callId] = r;
        return true;
      }),
    patchRun: (id, patch) => change((d) => Object.assign(d.runs[id], patch)),

    recentRuns: (n) => look((d) => Object.values(d.runs).sort((a, b) => b.createdAt - a.createdAt).slice(0, n)),
    getExam: (id) => look((d) => d.exams[id] ?? null),
    listExams: () => look((d) => Object.values(d.exams).sort((a, b) => b.opensAt - a.opensAt)),
    createExam: (e) => change((d) => (d.exams[e.id] ??= e)),
    setCommit: (id, chain, tx) => change((d) => void (exam(d, id).commits[chain] = tx)),
    setResult: (id, key, r) => change((d) => void (exam(d, id).results[key] = r)),
    setPressTx: (id, key, tx) => change((d) => void (exam(d, id).results[key].pressTx = tx)),
    setSeal: (id, chain, tx, root) =>
      change((d) => {
        exam(d, id).seals[chain] = tx;
        exam(d, id).resultsRoot = root;
      }),
    setGraded: (id, at) => change((d) => void (exam(d, id).gradedAt = at)),

    notes: () => look((d) => ({ agents: d.agents, exams: Object.values(d.exams).sort((a, b) => b.opensAt - a.opensAt) })),
  };
}

// ---------------------------------------------------------------- choose

function pick(): Store {
  const url = process.env.DATABASE_URL;
  if (url) return pgStore(url);
  if (process.env.NODE_ENV === "production" && process.env.INKAN_ALLOW_FILE_STORE !== "1") {
    throw new Error("DATABASE_URL is not set. A hosted deploy needs Postgres (Supabase); see DEPLOY.md.");
  }
  return fileStore();
}

let store: Store | null = null;
export function db(): Store {
  return (store ??= pick());
}
