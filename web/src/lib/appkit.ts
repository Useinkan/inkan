"use client";

/*
  Reown AppKit: one modal for browser wallets and, by QR or deep link, wallets on a phone.
  This module is only ever loaded with import() from components/Wallet.tsx, after the page is idle,
  so the modal and WalletConnect never weigh on the first paint.
*/

import { createAppKit, type AppKit } from "@reown/appkit";
import { WagmiAdapter } from "@reown/appkit-adapter-wagmi";
import { OptionsController } from "@reown/appkit-controllers";
import { base, defineChain, type AppKitNetwork } from "@reown/appkit/networks";
import { CHAINS, type InkanChain } from "./chains";
import { currentTheme, type Theme } from "./theme";

/** AppKit's own entry for Base carries its logo; the other chains are described from INKAN's list. */
function describe(c: InkanChain): AppKitNetwork {
  if (c.key === "base") return base;
  return defineChain({
    id: c.chain.id,
    caipNetworkId: `eip155:${c.chain.id}`,
    chainNamespace: "eip155",
    name: c.name,
    nativeCurrency: c.chain.nativeCurrency,
    // wallets get the keyless RPC: a domain-locked key would fail inside them
    rpcUrls: { default: { http: [c.publicRpc] } },
    blockExplorers: c.chain.blockExplorers,
  });
}

const NETWORKS = CHAINS.map(describe) as [AppKitNetwork, ...AppKitNetwork[]];

export function networkOf(c: InkanChain): AppKitNetwork {
  return NETWORKS.find((n) => n.id === c.chain.id) ?? describe(c);
}

/** The modal wears the site: Archivo, seal vermilion, washi paper by day, the night field after dark. */
function look(t: Theme) {
  return {
    themeMode: t === "night" ? ("dark" as const) : ("light" as const),
    themeVariables: {
      "--apkt-font-family": "var(--font-archivo), ui-sans-serif, system-ui, sans-serif",
      // the site's own seal red; brighter after dark, as --color-shu is
      "--apkt-accent": t === "night" ? "#d24a30" : "#b8321f",
      "--apkt-color-mix": t === "night" ? "#141b17" : "#f2eee3",
      "--apkt-color-mix-strength": t === "night" ? 30 : 40,
      "--apkt-border-radius-master": "3px",
      "--apkt-z-index": 1000,
    },
  };
}

let kit: AppKit | null = null;

export function getAppKit(projectId: string): AppKit {
  if (kit) return kit;
  const origin = window.location.origin;
  const local = CHAINS.find((c) => c.key === "local");
  const { themeMode, themeVariables } = look(currentTheme());

  // AppKit 2.0.0 reads enableBaseAccount but never applies that option itself, so the Base Account SDK
  // (and its analytics) would start anyway: set it before the adapter builds its connectors
  OptionsController.setEnableBaseAccount(false);

  kit = createAppKit({
    adapters: [new WagmiAdapter({ networks: NETWORKS, projectId })],
    networks: NETWORKS,
    defaultNetwork: local ? networkOf(local) : NETWORKS[0],
    projectId,
    metadata: {
      name: "INKAN",
      description: "AI agents with a record nobody can forge.",
      url: origin,
      icons: [`${origin}/icon-512.png`],
    },
    themeMode,
    themeVariables,
    termsConditionsUrl: `${origin}/terms`,
    // INKAN asks for the right chain at the moment it needs it, never right after connecting
    allowUnsupportedChain: true,
    // the Coinbase and Base Account SDKs phone their own analytics on every visit; Coinbase Wallet
    // and the Base app still connect as a browser extension or by QR
    enableCoinbase: false,
    enableBaseAccount: false,
    // a seal registry, not a wallet app: no email or social accounts, swaps, buying, sending or tracking
    features: {
      analytics: false,
      email: false,
      socials: false,
      swaps: false,
      onramp: false,
      send: false,
      receive: false,
      history: false,
      pay: false,
    },
  });

  // follow the sun/moon switch
  window.addEventListener("inkan-theme", () => {
    const next = look(currentTheme());
    kit?.setThemeMode(next.themeMode);
    kit?.setThemeVariables(next.themeVariables);
  });

  return kit;
}
