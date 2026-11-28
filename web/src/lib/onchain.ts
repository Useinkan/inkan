import "server-only";
import {
  createPublicClient,
  createWalletClient,
  http,
  keccak256,
  toBytes,
  parseEventLogs,
  type Address,
  type Hex,
  type PublicClient,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { CHAINS, getChain, liveChains, type ChainKey, type InkanChain } from "./chains";
import { registryAbi, vaultAbi } from "./abi";

const ZERO = "0x0000000000000000000000000000000000000000";

function serverRpc(c: InkanChain): string {
  // A keyed RPC can be set server-side only, without exposing it to the browser.
  const k = c.key.toUpperCase();
  return process.env[`${k}_RPC_URL`] || c.rpc;
}

const clients = new Map<ChainKey, PublicClient>();
export function publicClient(c: InkanChain): PublicClient {
  let pc = clients.get(c.key);
  if (!pc) {
    pc = createPublicClient({ chain: c.chain, transport: http(serverRpc(c), { retryCount: 2, timeout: 20_000 }) });
    clients.set(c.key, pc);
  }
  return pc;
}

export function keeperAccount() {
  const pk = process.env.KEEPER_PRIVATE_KEY;
  if (!pk || !/^0x[0-9a-fA-F]{64}$/.test(pk)) return null;
  return privateKeyToAccount(pk as Hex);
}

export function keeperWallet(c: InkanChain) {
  const account = keeperAccount();
  if (!account) return null;
  return createWalletClient({ account, chain: c.chain, transport: http(serverRpc(c)) });
}

export const examIdHash = (id: string) => keccak256(toBytes(`inkan:exam:${id}`));

// ------------------------------------------------------------------ reads

export type ChainAgent = {
  chain: ChainKey;
  agentId: number;
  owner: Address;
  vault: Address;
  profile: Hex;
  registeredAt: number;
  revoked: boolean;
};

export type VaultStats = {
  price: bigint;
  earned: bigint;
  costs: bigint;
  withdrawn: bigint;
  reserved: bigint;
  runs: number;
  refunds: number;
  dailyCap: bigint;
  paused: boolean;
};

export async function readAgent(c: InkanChain, agentId: number): Promise<ChainAgent | null> {
  if (!c.registry) return null;
  try {
    const a = await publicClient(c).readContract({
      address: c.registry,
      abi: registryAbi,
      functionName: "agent",
      args: [BigInt(agentId)],
    });
    return {
      chain: c.key,
      agentId,
      owner: a.owner,
      vault: a.vault,
      profile: a.profile,
      registeredAt: Number(a.registeredAt),
      revoked: a.revoked,
    };
  } catch {
    return null;
  }
}

export async function readAgents(c: InkanChain): Promise<ChainAgent[]> {
  if (!c.registry) return [];
  const pc = publicClient(c);
  const count = Number(
    await pc.readContract({ address: c.registry, abi: registryAbi, functionName: "agentCount" }),
  );
  if (count === 0) return [];
  const ids = Array.from({ length: count }, (_, i) => i + 1);
  const out: ChainAgent[] = [];
  // small batches: public RPCs rate-limit large multicall-less batches
  for (let i = 0; i < ids.length; i += 5) {
    const chunk = await Promise.all(ids.slice(i, i + 5).map((id) => readAgent(c, id)));
    for (const a of chunk) if (a) out.push(a);
  }
  return out;
}

export async function readAllAgents(): Promise<{ agents: ChainAgent[]; errors: ChainKey[] }> {
  const errors: ChainKey[] = [];
  const lists = await Promise.all(
    liveChains().map((c) =>
      readAgents(c).catch(() => {
        errors.push(c.key);
        return [] as ChainAgent[];
      }),
    ),
  );
  return { agents: lists.flat(), errors };
}

export async function readVault(c: InkanChain, vault: Address): Promise<VaultStats | null> {
  try {
    const s = await publicClient(c).readContract({ address: vault, abi: vaultAbi, functionName: "stats" });
    return {
      price: s[0],
      earned: s[1],
      costs: s[2],
      withdrawn: s[3],
      reserved: s[4],
      runs: Number(s[5]),
      refunds: Number(s[6]),
      dailyCap: s[7],
      paused: s[8],
    };
  } catch {
    return null;
  }
}

export async function readCall(c: InkanChain, vault: Address, callId: Hex) {
  const r = await publicClient(c).readContract({
    address: vault,
    abi: vaultAbi,
    functionName: "calls",
    args: [callId],
  });
  return { payer: r[0], amount: r[1], paidAt: Number(r[2]), status: Number(r[3]) as 0 | 1 | 2 | 3 };
}

export async function readExam(c: InkanChain, idHash: Hex) {
  if (!c.registry) return null;
  try {
    const e = await publicClient(c).readContract({
      address: c.registry,
      abi: registryAbi,
      functionName: "exam",
      args: [idHash],
    });
    return {
      paperHash: e.paperHash,
      committedAt: Number(e.committedAt),
      opensAt: Number(e.opensAt),
      resultsRoot: e.resultsRoot,
      gradedAt: Number(e.gradedAt),
    };
  } catch {
    return null;
  }
}

export async function readGrade(c: InkanChain, idHash: Hex, agentId: number) {
  if (!c.registry) return null;
  try {
    const g = await publicClient(c).readContract({
      address: c.registry,
      abi: registryAbi,
      functionName: "grade",
      args: [idHash, BigInt(agentId)],
    });
    if (Number(g.pressedAt) === 0) return null;
    return { score: g.score, outOf: g.outOf, answersHash: g.answersHash, pressedAt: Number(g.pressedAt) };
  } catch {
    return null;
  }
}

/** Find the AgentRegistered event in a registration transaction. */
export async function registrationFromTx(c: InkanChain, txHash: Hex) {
  const pc = publicClient(c);
  const receipt = await pc.waitForTransactionReceipt({ hash: txHash, timeout: 60_000 });
  if (receipt.status !== "success") return null;
  const logs = parseEventLogs({ abi: registryAbi, logs: receipt.logs, eventName: "AgentRegistered" }).filter(
    (l) => c.registry && l.address.toLowerCase() === c.registry.toLowerCase(),
  );
  const l = logs[0];
  if (!l) return null;
  return {
    agentId: Number(l.args.agentId),
    owner: l.args.owner,
    vault: l.args.vault,
    profile: l.args.profile,
    payToken: l.args.payToken,
    price: l.args.price,
  };
}

// ------------------------------------------------------------------ keeper writes

async function send(c: InkanChain, call: { address: Address; abi: typeof registryAbi | typeof vaultAbi; functionName: string; args: readonly unknown[] }) {
  const w = keeperWallet(c);
  if (!w) throw new Error("KEEPER_PRIVATE_KEY is not set");
  const pc = publicClient(c);
  // simulate first so a revert never costs gas
  const { request } = await pc.simulateContract({
    account: w.account,
    address: call.address,
    abi: call.abi,
    functionName: call.functionName,
    args: call.args,
  } as never);
  const hash = await w.writeContract(request as never);
  const receipt = await pc.waitForTransactionReceipt({ hash, timeout: 90_000 });
  if (receipt.status !== "success") throw new Error(`transaction reverted: ${hash}`);
  return hash;
}

export const keeper = {
  settle: (c: InkanChain, vault: Address, callId: Hex, cost: bigint) =>
    send(c, { address: vault, abi: vaultAbi, functionName: "settle", args: [callId, cost] }),
  refund: (c: InkanChain, vault: Address, callId: Hex) =>
    send(c, { address: vault, abi: vaultAbi, functionName: "refund", args: [callId] }),
  commitExam: (c: InkanChain, idHash: Hex, paperHash: Hex, opensAt: number) =>
    send(c, { address: c.registry!, abi: registryAbi, functionName: "commitExam", args: [idHash, paperHash, BigInt(opensAt)] }),
  pressGrade: (c: InkanChain, idHash: Hex, agentId: number, score: number, outOf: number, answersHash: Hex) =>
    send(c, {
      address: c.registry!,
      abi: registryAbi,
      functionName: "pressGrade",
      args: [idHash, BigInt(agentId), score, outOf, answersHash],
    }),
  sealResults: (c: InkanChain, idHash: Hex, root: Hex) =>
    send(c, { address: c.registry!, abi: registryAbi, functionName: "sealResults", args: [idHash, root] }),
};

export { CHAINS, getChain, ZERO };
