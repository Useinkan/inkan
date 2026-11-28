import { defineChain, type Address, type Chain } from "viem";

export type ChainKey = "robinhood" | "elysium" | "base" | "local";

export type PayToken = {
  address: Address | null; // null = the chain's native coin
  symbol: string;
  decimals: number;
  stable: boolean; // 1 unit = 1 USD
  coingeckoId?: string; // price source when not stable
};

export type InkanChain = {
  key: ChainKey;
  name: string;
  short: string;
  chain: Chain;
  rpc: string;
  /** Keyless RPC handed to wallets (add network). A domain-locked key fails inside a wallet. */
  publicRpc: string;
  explorer: string;
  registry: Address | null;
  pay: PayToken;
};

const addr = (v: string | undefined) => (v && /^0x[0-9a-fA-F]{40}$/.test(v.trim()) ? (v.trim() as Address) : null);

type PayEnv = { token?: string; symbol?: string; decimals?: string; stable?: string };

function payToken(e: PayEnv, native: PayToken): PayToken {
  const a = addr(e.token);
  if (!a) return native;
  return {
    address: a,
    symbol: e.symbol || "USD",
    decimals: Number(e.decimals || 6),
    stable: (e.stable || "1") === "1",
  };
}

// NEXT_PUBLIC_ values must be read literally for the client bundle.
const RH_PUBLIC = "https://rpc.mainnet.chain.robinhood.com";
const EL_PUBLIC = "https://rpc.elysium.kinetiq.xyz";
const BASE_PUBLIC = "https://mainnet.base.org";
const RH_RPC = process.env.NEXT_PUBLIC_ROBINHOOD_RPC_URL || RH_PUBLIC;
const EL_RPC = process.env.NEXT_PUBLIC_ELYSIUM_RPC_URL || EL_PUBLIC;
const BASE_RPC = process.env.NEXT_PUBLIC_BASE_RPC_URL || BASE_PUBLIC;
/** Circle's native USDC on Base. */
const BASE_USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" as Address;

const robinhood = defineChain({
  id: 4663,
  name: "Robinhood Chain",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: [RH_RPC] } },
  blockExplorers: { default: { name: "Blockscout", url: "https://robinhoodchain.blockscout.com" } },
});

const elysium = defineChain({
  id: 99901,
  name: "Elysium",
  nativeCurrency: { name: "HYPE", symbol: "HYPE", decimals: 18 },
  rpcUrls: { default: { http: [EL_RPC] } },
  blockExplorers: { default: { name: "Elysium explorer", url: "https://elysium.kinetiq.xyz" } },
});

const base = defineChain({
  id: 8453,
  name: "Base",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: [BASE_RPC] } },
  blockExplorers: { default: { name: "Basescan", url: "https://basescan.org" } },
});

const local = defineChain({
  id: 31337,
  name: "Local devnet",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: ["http://127.0.0.1:8545"] } },
});

function build(): InkanChain[] {
  const list: InkanChain[] = [
    {
      key: "robinhood",
      name: "Robinhood Chain",
      short: "Robinhood",
      chain: robinhood,
      rpc: RH_RPC,
      publicRpc: RH_PUBLIC,
      explorer: "https://robinhoodchain.blockscout.com",
      registry: addr(process.env.NEXT_PUBLIC_REGISTRY_ROBINHOOD),
      pay: payToken(
        {
          token: process.env.NEXT_PUBLIC_PAY_TOKEN_ROBINHOOD,
          symbol: process.env.NEXT_PUBLIC_PAY_SYMBOL_ROBINHOOD,
          decimals: process.env.NEXT_PUBLIC_PAY_DECIMALS_ROBINHOOD,
          stable: process.env.NEXT_PUBLIC_PAY_STABLE_ROBINHOOD,
        },
        {
        address: null,
        symbol: "ETH",
        decimals: 18,
        stable: false,
        coingeckoId: "ethereum",
        },
      ),
    },
    {
      key: "elysium",
      name: "Elysium",
      short: "Elysium",
      chain: elysium,
      rpc: EL_RPC,
      publicRpc: EL_PUBLIC,
      explorer: "https://elysium.kinetiq.xyz",
      registry: addr(process.env.NEXT_PUBLIC_REGISTRY_ELYSIUM),
      pay: payToken(
        {
          token: process.env.NEXT_PUBLIC_PAY_TOKEN_ELYSIUM,
          symbol: process.env.NEXT_PUBLIC_PAY_SYMBOL_ELYSIUM,
          decimals: process.env.NEXT_PUBLIC_PAY_DECIMALS_ELYSIUM,
          stable: process.env.NEXT_PUBLIC_PAY_STABLE_ELYSIUM,
        },
        {
        address: null,
        symbol: "HYPE",
        decimals: 18,
        stable: false,
        coingeckoId: "hyperliquid",
        },
      ),
    },
    {
      key: "base",
      name: "Base",
      short: "Base",
      chain: base,
      rpc: BASE_RPC,
      publicRpc: BASE_PUBLIC,
      explorer: "https://basescan.org",
      registry: addr(process.env.NEXT_PUBLIC_REGISTRY_BASE),
      // paid in USDC by default; NEXT_PUBLIC_PAY_TOKEN_BASE can point at another token
      pay: payToken(
        {
          token: process.env.NEXT_PUBLIC_PAY_TOKEN_BASE || BASE_USDC,
          symbol: process.env.NEXT_PUBLIC_PAY_SYMBOL_BASE || "USDC",
          decimals: process.env.NEXT_PUBLIC_PAY_DECIMALS_BASE || "6",
          stable: process.env.NEXT_PUBLIC_PAY_STABLE_BASE,
        },
        { address: null, symbol: "ETH", decimals: 18, stable: false, coingeckoId: "ethereum" },
      ),
    },
  ];
  if (process.env.NEXT_PUBLIC_LOCAL_CHAIN === "1") {
    list.push({
      key: "local",
      name: "Local devnet",
      short: "Local",
      chain: local,
      rpc: "http://127.0.0.1:8545",
      publicRpc: "http://127.0.0.1:8545",
      explorer: "",
      registry: addr(process.env.NEXT_PUBLIC_REGISTRY_LOCAL),
      pay: { address: null, symbol: "ETH", decimals: 18, stable: false, coingeckoId: "ethereum" },
    });
  }
  return list;
}

export const CHAINS: InkanChain[] = build();

export function getChain(key: string): InkanChain | null {
  return CHAINS.find((c) => c.key === key) ?? null;
}

export function liveChains(): InkanChain[] {
  return CHAINS.filter((c) => c.registry);
}

export function txUrl(c: InkanChain, hash: string) {
  return c.explorer ? `${c.explorer}/tx/${hash}` : "";
}

export function addressUrl(c: InkanChain, a: string) {
  return c.explorer ? `${c.explorer}/address/${a}` : "";
}
