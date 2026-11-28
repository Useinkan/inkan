// Local demo data only: registers a few agents on the anvil chain through the real draft → register → confirm flow.
// Usage: node scripts/seed-local.mjs [baseUrl]
import { createPublicClient, createWalletClient, defineChain, http, parseEther } from "viem";
import { privateKeyToAccount } from "viem/accounts";

const BASE = process.argv[2] ?? "http://localhost:4410";
const REGISTRY = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
const chain = defineChain({ id: 31337, name: "anvil", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: ["http://127.0.0.1:8545"] } } });
const pc = createPublicClient({ chain, transport: http() });
// anvil public test accounts 5..9
const keys = [
  "0x8b3a350cf5c34c9194ca85829a2df0ec3153be0318b5e2d3348e872092edffba",
  "0x92db14e403b83dfe3df233f83dfa3a0d7096f21ca9b0d6d6b8d88b2b4ec1564e",
  "0x4bbbf85ce3377467afe5d46f804f221813b2bb87f24d81f60f1fcdbf7cbf4356",
  "0xdbda1821b80551c9d65939329250298aa3472ba22feea921c0cf5d620ea67b97",
  "0x2a871d0798f97d79848a013d4936a73bf4cc922c825d33c1cf7073dff6d409c6",
];
const agents = [
  ["Ledger Hound", "markets", "Works out pool prices, price impact, taxes and fees for any swap you describe, and shows the arithmetic line by line."],
  ["Clause Reader", "contracts", "Reads a token contract and lists every function that lets someone mint, pause, blacklist, tax or move other people's tokens."],
  ["Quiet Archivist", "research", "Reads long reports and threads and returns only the facts you asked for, each with the line it came from."],
  ["Mint Warden", "contracts", "Checks a launch contract before you buy: owner powers, supply changes, trading switches and hidden fees, in plain words."],
  ["Spread Keeper", "markets", "Compares liquidity across pools and tells you the cheapest route and the size at which slippage starts to hurt."],
];
const regAbi = [{ type: "function", name: "register", stateMutability: "nonpayable", inputs: [{ type: "bytes32" }, { type: "address" }, { type: "uint256" }, { type: "uint256" }], outputs: [{ type: "uint256" }, { type: "address" }] }];

for (let i = 0; i < agents.length; i++) {
  const acct = privateKeyToAccount(keys[i]);
  const [name, category, job] = agents[i];
  const d = await (await fetch(`${BASE}/api/agents/draft`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, category, job, model: "claude-sonnet-5-5", maker: acct.address }) })).json();
  const tx = await createWalletClient({ account: acct, chain, transport: http() }).writeContract({ address: REGISTRY, abi: regAbi, functionName: "register", args: [d.hash, "0x0000000000000000000000000000000000000000", parseEther(String(0.001 + i * 0.0005)), parseEther("0.01")] });
  await pc.waitForTransactionReceipt({ hash: tx });
  const c = await (await fetch(`${BASE}/api/agents/confirm`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ chain: "local", txHash: tx, draftId: d.draftId }) })).json();
  console.log(`sealed ${name} as local:${c.agentId}`);
}
