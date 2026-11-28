// End-to-end check against a local anvil chain and the dev server (see DEPLOY.md, "Local test").
// Usage: node scripts/e2e-local.mjs [baseUrl]
import { createPublicClient, createWalletClient, defineChain, http, parseEther, toHex, formatEther } from "viem";
import { privateKeyToAccount } from "viem/accounts";

const BASE = process.argv[2] ?? "http://localhost:4410";
const REGISTRY = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
const chain = defineChain({ id: 31337, name: "anvil", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: ["http://127.0.0.1:8545"] } } });
// anvil's public test accounts 3 and 4
const maker = privateKeyToAccount("0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6");
const customer = privateKeyToAccount("0x47e179ec197488593b187f80a00eb0da91f1b9d0b13f8733639f19c30a34926a");
const pc = createPublicClient({ chain, transport: http() });
const wallet = (account) => createWalletClient({ account, chain, transport: http() });

const regAbi = [
  { type: "function", name: "register", stateMutability: "nonpayable", inputs: [{ type: "bytes32" }, { type: "address" }, { type: "uint256" }, { type: "uint256" }], outputs: [{ type: "uint256" }, { type: "address" }] },
];
const vaultAbi = [
  { type: "function", name: "pay", stateMutability: "payable", inputs: [{ type: "bytes32" }], outputs: [] },
  { type: "function", name: "stats", stateMutability: "view", inputs: [], outputs: Array(9).fill(0).map((_, i) => ({ type: i === 8 ? "bool" : "uint256" })) },
];

const ok = (cond, msg) => {
  if (!cond) throw new Error(`FAIL: ${msg}`);
  console.log(`ok  ${msg}`);
};
const post = async (path, body) => {
  const r = await fetch(`${BASE}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json() };
};
const get = async (path) => {
  const r = await fetch(`${BASE}${path}`);
  return { status: r.status, body: await r.json() };
};

// 1. draft
const d = await post("/api/agents/draft", {
  name: "Quiet Auditor",
  job: "Reads Solidity contracts pasted by the customer and lists, in plain words, every address that can move, mint, freeze or tax other people's tokens.",
  category: "contracts",
  model: "claude-sonnet-5-5",
  maker: maker.address,
});
ok(d.status === 200 && d.body.hash, `draft created ${d.body.hash}`);

// bad drafts are refused
const bad = await post("/api/agents/draft", { name: "x", job: "short", category: "contracts", maker: maker.address });
ok(bad.status === 400, `bad draft refused: ${bad.body.error}`);

// 2. register on chain
const price = parseEther("0.002");
const tx = await wallet(maker).writeContract({ address: REGISTRY, abi: regAbi, functionName: "register", args: [d.body.hash, "0x0000000000000000000000000000000000000000", price, parseEther("0.01")] });
await pc.waitForTransactionReceipt({ hash: tx });
ok(true, `registered tx ${tx}`);

// 3. confirm
const conf = await post("/api/agents/confirm", { chain: "local", txHash: tx, draftId: d.body.draftId });
ok(conf.status === 200 && conf.body.agentId >= 1, `confirmed agent ${conf.body.agentId} vault ${conf.body.vault}`);
const agentId = conf.body.agentId;
const vault = conf.body.vault;

// a second confirm of the same draft fails (draft consumed)
const again = await post("/api/agents/confirm", { chain: "local", txHash: tx, draftId: d.body.draftId });
ok(again.status === 404, "draft cannot be confirmed twice");

// 4. record
const rec = await get(`/api/agents/local/${agentId}`);
ok(rec.status === 200 && rec.body.profileMatches === true, "record: profile matches its seal");
ok(rec.body.profile.name === "Quiet Auditor", "record: readable profile shown");

// 5. paid run
const callId = toHex(crypto.getRandomValues(new Uint8Array(32)));
const payTx = await wallet(customer).writeContract({ address: vault, abi: vaultAbi, functionName: "pay", args: [callId], value: price });
await pc.waitForTransactionReceipt({ hash: payTx });
const run = await post("/api/run", { chain: "local", agentId, callId, input: "contract Token { function mint() public {} }" });
console.log("    run:", run.status, run.body.status, run.body.error ?? "", run.body.cost ? `cost ${formatEther(BigInt(run.body.cost))} ETH` : "");
ok(["settled", "refunded"].includes(run.body.status), `run finished as ${run.body.status}`);
const stats = await pc.readContract({ address: vault, abi: vaultAbi, functionName: "stats" });
if (run.body.status === "settled") {
  ok(stats[1] === price, `vault earned ${formatEther(stats[1])} ETH`);
  ok(stats[2] === BigInt(run.body.cost), `vault costs ${formatEther(stats[2])} ETH match the receipt`);
  ok(stats[5] === 1n, "one paid run counted");
}
// replaying the same call id returns the stored run, no second charge
const replay = await post("/api/run", { chain: "local", agentId, callId, input: "again" });
ok(replay.body.status === run.body.status, "replayed call id returns the same run");
// unpaid call id is refused
const unpaid = await post("/api/run", { chain: "local", agentId, callId: toHex(crypto.getRandomValues(new Uint8Array(32))), input: "free?" });
ok(unpaid.status === 402, "unpaid call refused");

// 6. exam duty: set + commit
const duty1 = await get("/api/cron/duty");
console.log("    duty:", duty1.body.log.join(" | "));
const exams = await get("/api/exams");
const ex = exams.body.exams[0];
ok(ex && ex.commits.local, `exam ${ex?.id} committed on local chain`);
ok(ex.paper === null, "paper hidden before it opens");

console.log(`    waiting for the exam to open at ${new Date(ex.opensAt * 1000).toISOString()} ...`);
await new Promise((r) => setTimeout(r, Math.max(0, ex.opensAt * 1000 - Date.now()) + 4000));
// anvil only mines on transactions; nudge its clock forward to now
await fetch("http://127.0.0.1:8545", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "evm_mine", params: [] }) });

// note: the agent was registered before the exam opened, so it sits it
const duty2 = await get("/api/cron/duty");
console.log("    duty:", duty2.body.log.join(" | "));
const exam = await get(`/api/exams/${ex.id}`);
ok(exam.body.open && exam.body.paper, "paper published after opening");
ok(exam.body.recomputed === exam.body.paperHash, "published paper re-hashes to the committed hash");
const res = exam.body.results.find((r) => r.chain === "local" && r.agentId === agentId);
ok(res && res.pressTx, `grade ${res?.score}/${res?.outOf} pressed on chain`);
ok(exam.body.seals.local, "results sealed on chain");

const rec2 = await get(`/api/agents/local/${agentId}`);
ok(rec2.body.latest && rec2.body.latest.score === res.score, "record shows the pressed grade");
console.log("\nall checks passed");
