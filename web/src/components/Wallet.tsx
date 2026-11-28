"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode, useSyncExternalStore } from "react";
import { createPublicClient, createWalletClient, custom, http, type Address, type EIP1193Provider } from "viem";
import type { AppKit } from "@reown/appkit";
import { CHAINS, getChain, type InkanChain } from "@/lib/chains";

type WalletState = {
  address: Address | null;
  chainId: number | null;
  hasWallet: boolean;
  connecting: boolean;
  error: string | null;
  connect: () => Promise<Address | null>;
  /** Opens the connected wallet's panel (address, network, disconnect). */
  manage: () => void;
  ensureChain: (c: InkanChain) => Promise<void>;
  wallet: (c: InkanChain) => ReturnType<typeof createWalletClient> | null;
  reader: (c: InkanChain) => ReturnType<typeof createPublicClient>;
};

const Ctx = createContext<WalletState | null>(null);

/**
 * Reown (WalletConnect) project id. With it, the Reown modal connects browser wallets and phones (QR or deep link).
 * Without it, only a wallet injected into the browser works.
 */
const REOWN = (process.env.NEXT_PUBLIC_REOWN_PROJECT_ID || "").trim();

const reader = (c: InkanChain) => createPublicClient({ chain: c.chain, transport: http(c.rpc) });

/** Wallets answer eth_chainId as hex; WalletConnect's provider can answer with a plain number. */
function chainNumber(v: unknown): number {
  if (typeof v === "number") return v;
  const s = String(v);
  return parseInt(s, s.startsWith("0x") ? 16 : 10);
}

export function WalletProvider({ children }: { children: ReactNode }) {
  return REOWN ? <ReownWallet>{children}</ReownWallet> : <BrowserWallet>{children}</BrowserWallet>;
}

// ---------------------------------------------------------------- Reown AppKit

let kitLoad: Promise<AppKit> | null = null;

function loadKit(): Promise<AppKit> {
  if (!kitLoad) {
    kitLoad = import("@/lib/appkit")
      .then((m) => m.getAppKit(REOWN))
      .catch((e) => {
        kitLoad = null;
        throw e;
      });
  }
  return kitLoad;
}

function ReownWallet({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<Address | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [status, setStatus] = useState<string>("disconnected");
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const kit = useRef<AppKit | null>(null);

  // load the modal once the page is idle, so a saved session comes back without a click
  useEffect(() => {
    let cancelled = false;
    let offAccount: (() => void) | undefined;
    let offNetwork: (() => void) | undefined;
    const start = () => {
      loadKit()
        .then((k) => {
          if (cancelled) return;
          kit.current = k;
          offAccount = k.subscribeAccount((s) => {
            setAddress(s.isConnected && s.address ? (s.address as Address) : null);
            setStatus(s.status ?? "disconnected");
          }, "eip155");
          offNetwork = k.subscribeNetwork((n) => setChainId(n.chainId == null ? null : chainNumber(n.chainId)));
          const a = k.getAddress("eip155");
          if (k.getIsConnectedState() && a) setAddress(a as Address);
          const id = k.getChainId();
          if (id != null) setChainId(chainNumber(id));
        })
        .catch(() => {});
    };
    const idle = "requestIdleCallback" in window;
    const handle = idle ? window.requestIdleCallback(start, { timeout: 2500 }) : window.setTimeout(start, 1200);
    return () => {
      cancelled = true;
      if (idle) window.cancelIdleCallback(handle);
      else window.clearTimeout(handle);
      offAccount?.();
      offNetwork?.();
    };
  }, []);

  const connect = useCallback(async (): Promise<Address | null> => {
    setError(null);
    setOpening(true);
    try {
      const k = await loadKit();
      kit.current = k;
      const now = k.getAddress("eip155");
      if (k.getIsConnectedState() && now) return now as Address;
      // resolve with the account once one connects, or with null when the modal is closed without one
      return await new Promise<Address | null>((resolve) => {
        let settled = false;
        let shown = false;
        let offAccount: (() => void) | null = null;
        let offState: (() => void) | null = null;
        const settle = (a: Address | null) => {
          if (settled) return;
          settled = true;
          offAccount?.();
          offState?.();
          resolve(a);
        };
        offAccount = k.subscribeAccount((s) => {
          if (s.isConnected && s.address) settle(s.address as Address);
        }, "eip155");
        if (settled) offAccount();
        offState = k.subscribeState((s) => {
          if (s.open) shown = true;
          else if (shown)
            window.setTimeout(() => {
              const a = k.getAddress("eip155");
              settle(k.getIsConnectedState() && a ? (a as Address) : null);
            }, 400);
        });
        if (settled) offState();
        k.open({ view: "Connect", namespace: "eip155" }).catch(() => settle(null));
      });
    } catch (e) {
      setError((e as Error).message?.slice(0, 140) || "Could not open the wallet window.");
      return null;
    } finally {
      setOpening(false);
    }
  }, []);

  const manage = useCallback(() => {
    loadKit()
      .then((k) => k.open({ view: "Account", namespace: "eip155" }))
      .catch(() => {});
  }, []);

  const ensureChain = useCallback(async (c: InkanChain) => {
    const k = await loadKit();
    const p = k.getWalletProvider() as EIP1193Provider | undefined;
    if (!p) throw new Error("Connect a wallet first.");
    const current = chainNumber(await p.request({ method: "eth_chainId" }));
    if (current === c.chain.id) return;
    const { networkOf } = await import("@/lib/appkit");
    await k.switchNetwork(networkOf(c), { throwOnFailure: true });
    const after = chainNumber(await p.request({ method: "eth_chainId" }));
    if (after !== c.chain.id) throw new Error(`Switch your wallet to ${c.name}, then try again.`);
  }, []);

  const wallet = useCallback(
    (c: InkanChain) => {
      const p = kit.current?.getWalletProvider() as EIP1193Provider | undefined;
      if (!p || !address) return null;
      return createWalletClient({ account: address, chain: c.chain, transport: custom(p) });
    },
    [address],
  );

  const connecting = opening || status === "connecting" || status === "reconnecting";
  const value = useMemo(
    () => ({ address, chainId, hasWallet: true, connecting, error, connect, manage, ensureChain, wallet, reader }),
    [address, chainId, connecting, error, connect, manage, ensureChain, wallet],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// ---------------------------------------------------------------- browser wallet only (no Reown project id)

const noSubscribe = () => () => {};
const noop = () => {};

function injected(): EIP1193Provider | null {
  if (typeof window === "undefined") return null;
  return ((window as unknown as { ethereum?: EIP1193Provider }).ethereum ?? null) as EIP1193Provider | null;
}

function BrowserWallet({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<Address | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const hasWallet = useSyncExternalStore(noSubscribe, () => Boolean(injected()), () => false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const p = injected();
    if (!p) return;
    p.request({ method: "eth_accounts" })
      .then((a) => setAddress(((a as Address[])[0] ?? null) as Address | null))
      .catch(() => {});
    p.request({ method: "eth_chainId" })
      .then((id) => setChainId(chainNumber(id)))
      .catch(() => {});
    const onAccounts = (a: unknown) => setAddress(((a as Address[])[0] ?? null) as Address | null);
    const onChain = (id: unknown) => setChainId(chainNumber(id));
    p.on?.("accountsChanged", onAccounts);
    p.on?.("chainChanged", onChain);
    return () => {
      p.removeListener?.("accountsChanged", onAccounts);
      p.removeListener?.("chainChanged", onChain);
    };
  }, []);

  const connect = useCallback(async () => {
    const p = injected();
    if (!p) {
      setError("No browser wallet found. Install one, then reload.");
      return null;
    }
    setConnecting(true);
    setError(null);
    try {
      const a = (await p.request({ method: "eth_requestAccounts" })) as Address[];
      setAddress(a[0] ?? null);
      return a[0] ?? null;
    } catch (e) {
      setError((e as Error).message?.slice(0, 140) ?? "Connection refused.");
      return null;
    } finally {
      setConnecting(false);
    }
  }, []);

  const ensureChain = useCallback(async (c: InkanChain) => {
    const p = injected();
    if (!p) throw new Error("No browser wallet found.");
    const hex = `0x${c.chain.id.toString(16)}`;
    const current = chainNumber(await p.request({ method: "eth_chainId" }));
    if (current === c.chain.id) return;
    try {
      await p.request({ method: "wallet_switchEthereumChain", params: [{ chainId: hex }] });
    } catch (e) {
      const code = (e as { code?: number }).code;
      if (code !== 4902 && code !== -32603) throw e;
      await p.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: hex,
            chainName: c.name,
            nativeCurrency: c.chain.nativeCurrency,
            rpcUrls: [c.publicRpc],
            blockExplorerUrls: c.explorer ? [c.explorer] : undefined,
          },
        ],
      });
    }
  }, []);

  const wallet = useCallback(
    (c: InkanChain) => {
      const p = injected();
      if (!p || !address) return null;
      return createWalletClient({ account: address, chain: c.chain, transport: custom(p) });
    },
    [address],
  );

  const value = useMemo(
    () => ({ address, chainId, hasWallet, connecting, error, connect, manage: noop, ensureChain, wallet, reader }),
    [address, chainId, hasWallet, connecting, error, connect, ensureChain, wallet],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useWallet() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useWallet outside WalletProvider");
  return v;
}

export function chainName(id: number | null) {
  return CHAINS.find((c) => c.chain.id === id)?.short ?? (id ? `chain ${id}` : "");
}

export { getChain };
