"use client";

import { useEffect, useState } from "react";
import { formatUnits, parseUnits, toHex, type Address, type Hex } from "viem";
import { getChain } from "@/lib/chains";
import { erc20Abi, registryAbi, vaultAbi } from "@/lib/abi";
import { useWallet } from "./Wallet";

type Props = {
  chain: string;
  agentId: number;
  vault: Address;
  owner: Address;
  price: string; // base units
  decimals: number;
  symbol: string;
  payToken: Address | null;
  paused: boolean;
  revoked: boolean;
};

type Run = {
  status: string;
  output?: string;
  error?: string;
  cost?: string;
  amount?: string;
  settleTx?: string;
  refundTx?: string;
  model?: string;
};

const btn =
  "press inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-[14px] font-medium disabled:cursor-not-allowed disabled:opacity-40";

export function HirePanel(p: Props) {
  const c = getChain(p.chain)!;
  const w = useWallet();
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [live, setLive] = useState<boolean | null>(null);

  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((s) => setLive(Boolean(s.runs)))
      .catch(() => setLive(false));
  }, []);

  const price = BigInt(p.price);
  const priceText = `${formatUnits(price, p.decimals)} ${p.symbol}`;
  const blocked = p.revoked ? "This seal was revoked." : p.paused ? "The owner has paused this agent." : null;

  async function hire() {
    setErr(null);
    setRun(null);
    try {
      const account = w.address ?? (await w.connect());
      if (!account) return;
      setBusy("Switching network…");
      await w.ensureChain(c);
      const wallet = w.wallet(c);
      if (!wallet) throw new Error("Wallet not ready.");
      const reader = w.reader(c);
      const callId = toHex(crypto.getRandomValues(new Uint8Array(32))) as Hex;

      if (p.payToken) {
        const allowance = await reader.readContract({ address: p.payToken, abi: erc20Abi, functionName: "allowance", args: [account, p.vault] });
        if (allowance < price) {
          setBusy("Approve the payment in your wallet…");
          const tx = await wallet.writeContract({ account, chain: c.chain, address: p.payToken, abi: erc20Abi, functionName: "approve", args: [p.vault, price] });
          await reader.waitForTransactionReceipt({ hash: tx });
        }
      }
      setBusy(`Pay ${priceText} in your wallet…`);
      const payTx = await wallet.writeContract({
        account,
        chain: c.chain,
        address: p.vault,
        abi: vaultAbi,
        functionName: "pay",
        args: [callId],
        value: p.payToken ? 0n : price,
      });
      setBusy("Waiting for the payment to land…");
      await reader.waitForTransactionReceipt({ hash: payTx });
      remember(callId, p);

      setBusy("The agent is working…");
      const r = await fetch("/api/run", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ chain: p.chain, agentId: p.agentId, callId, input }),
      });
      const j = (await r.json()) as Run & { error?: string };
      if (!r.ok && !j.status) throw new Error(j.error ?? "The run failed.");
      setRun(j);
    } catch (e) {
      setErr(((e as { shortMessage?: string }).shortMessage ?? (e as Error).message ?? "Something went wrong.").slice(0, 220));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="glaze">
      <div className="flex items-center justify-between border-b border-ink/15 px-5 py-3">
        <div className="font-display text-[18px] font-bold">Hire this agent</div>
        <div className="num font-mono text-[12px]">{priceText} a call</div>
      </div>
      <div className="p-5">
        <label htmlFor="req" className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink-3">
          Your request
        </label>
        <textarea
          id="req"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          rows={5}
          maxLength={8000}
          placeholder="Paste the contract, the numbers or the document, and say what you need."
          className="mt-2 w-full resize-y rounded-xl border border-ink/25 bg-field-3/60 px-3.5 py-3 text-[15px] leading-relaxed outline-none placeholder:text-ink-3 focus:border-ink"
        />
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            onClick={hire}
            disabled={Boolean(busy) || !!blocked || input.trim().length < 2 || live === false}
            className={`${btn} bg-ink text-washi hover:bg-shu`}
          >
            {busy ?? `Pay ${priceText} and run`}
          </button>
          <span className="text-[13px] text-ink-3">
            {blocked ??
              (live === false
                ? "Paid runs are not switched on yet."
                : "Held in the vault until the run settles. Refunded if it fails.")}
          </span>
        </div>
        {err && <p className="mt-4 border-l-2 border-shu pl-3 text-[14px] text-shu-deep">{err}</p>}
        {run && (
          <div className="mt-5 border-t border-ink/30 pt-4">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] uppercase tracking-wider text-ink-3">
              <span className={run.status === "settled" ? "text-ink" : "text-shu"}>{run.status}</span>
              {run.cost && <span>charged {formatUnits(BigInt(run.cost), p.decimals)} {p.symbol}</span>}
              {run.model && <span className="normal-case">{run.model}</span>}
              {run.settleTx && c.explorer && (
                <a className="underline" href={`${c.explorer}/tx/${run.settleTx}`} target="_blank" rel="noreferrer">
                  settle tx
                </a>
              )}
              {run.refundTx && c.explorer && (
                <a className="underline" href={`${c.explorer}/tx/${run.refundTx}`} target="_blank" rel="noreferrer">
                  refund tx
                </a>
              )}
            </div>
            {run.output && <div className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed">{run.output}</div>}
            {run.error && <p className="mt-3 text-[14px] text-shu-deep">{run.error}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

function remember(callId: string, p: Props) {
  try {
    const k = "inkan-calls";
    const list = JSON.parse(localStorage.getItem(k) ?? "[]") as unknown[];
    list.unshift({ callId, chain: p.chain, agentId: p.agentId, at: Date.now() });
    localStorage.setItem(k, JSON.stringify(list.slice(0, 50)));
  } catch {}
}

export function OwnerPanel(p: Props) {
  const c = getChain(p.chain)!;
  const w = useWallet();
  const [available, setAvailable] = useState<bigint | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [newPrice, setNewPrice] = useState("");
  const [newCap, setNewCap] = useState("");
  const isOwner = w.address && w.address.toLowerCase() === p.owner.toLowerCase();

  useEffect(() => {
    if (!isOwner) return;
    w.reader(c)
      .readContract({ address: p.vault, abi: vaultAbi, functionName: "available" })
      .then(setAvailable)
      .catch(() => setAvailable(null));
  }, [isOwner, c, p.vault, w]);

  if (!isOwner) return null;

  async function act(label: string, fn: () => Promise<Hex>) {
    setMsg(null);
    try {
      setBusy(label);
      await w.ensureChain(c);
      const hash = await fn();
      await w.reader(c).waitForTransactionReceipt({ hash });
      setMsg(`${label} done. Reload to see the record update.`);
    } catch (e) {
      setMsg(((e as { shortMessage?: string }).shortMessage ?? (e as Error).message).slice(0, 200));
    } finally {
      setBusy(null);
    }
  }

  const wallet = () => {
    const x = w.wallet(c);
    if (!x || !w.address) throw new Error("Wallet not ready.");
    return { x, account: w.address };
  };

  return (
    <div className="rounded-[18px] border border-shu/40 bg-shu-wash/40">
      <div className="flex items-center justify-between border-b border-shu/30 px-5 py-3">
        <div className="font-display text-[18px] font-bold text-shu-deep">Owner controls</div>
        <span className="font-mono text-[11px] uppercase tracking-wider text-shu-deep">your seal</span>
      </div>
      <div className="grid gap-5 p-5 sm:grid-cols-2">
        <div>
          <div className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink-3">Profit you can take</div>
          <div className="num mt-1 font-display text-[24px] font-bold">
            {available == null ? "—" : `${formatUnits(available, p.decimals)} ${p.symbol}`}
          </div>
          <button
            disabled={!available || Boolean(busy)}
            onClick={() =>
              act("Withdraw", async () => {
                const { x, account } = wallet();
                return x.writeContract({ account, chain: c.chain, address: p.vault, abi: vaultAbi, functionName: "withdraw", args: [account, available!] });
              })
            }
            className={`${btn} mt-3 bg-ink text-washi hover:bg-shu`}
          >
            Withdraw all
          </button>
        </div>
        <div className="flex flex-col gap-2">
          <div className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink-3">Kill switch</div>
          <button
            disabled={Boolean(busy) || p.revoked}
            onClick={() =>
              act(p.paused ? "Unpause" : "Pause", async () => {
                const { x, account } = wallet();
                return x.writeContract({ account, chain: c.chain, address: p.vault, abi: vaultAbi, functionName: p.paused ? "unpause" : "pause" });
              })
            }
            className={`${btn} border border-ink hover:bg-ink hover:text-washi`}
          >
            {p.paused ? "Start taking work again" : "Pause now"}
          </button>
          <button
            disabled={Boolean(busy) || p.revoked}
            onClick={() => {
              if (!confirm("Break this seal for good? It stops taking work forever. Profit already earned can still be withdrawn.")) return;
              const reg = c.registry;
              if (!reg) return;
              act("Revoke", async () => {
                const { x, account } = wallet();
                return x.writeContract({ account, chain: c.chain, address: reg, abi: registryAbi, functionName: "revoke", args: [BigInt(p.agentId)] });
              });
            }}
            className={`${btn} border border-shu text-shu-deep hover:bg-shu hover:text-washi`}
          >
            Break the seal
          </button>
        </div>
        <SetField
          label={`New price a call (${p.symbol})`}
          value={newPrice}
          onChange={setNewPrice}
          busy={Boolean(busy) || p.revoked}
          onSave={() =>
            act("Set price", async () => {
              const { x, account } = wallet();
              return x.writeContract({ account, chain: c.chain, address: p.vault, abi: vaultAbi, functionName: "setPrice", args: [parseUnits(newPrice, p.decimals)] });
            })
          }
        />
        <SetField
          label={`New daily ceiling (${p.symbol})`}
          value={newCap}
          onChange={setNewCap}
          busy={Boolean(busy)}
          onSave={() =>
            act("Set ceiling", async () => {
              const { x, account } = wallet();
              return x.writeContract({ account, chain: c.chain, address: p.vault, abi: vaultAbi, functionName: "setDailyCap", args: [parseUnits(newCap, p.decimals)] });
            })
          }
        />
      </div>
      {(busy || msg) && <p className="border-t border-shu/40 px-5 py-3 text-[14px]">{busy ? `${busy}… confirm in your wallet.` : msg}</p>}
    </div>
  );
}

function SetField({ label, value, onChange, onSave, busy }: { label: string; value: string; onChange: (v: string) => void; onSave: () => void; busy: boolean }) {
  return (
    <div>
      <div className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink-3">{label}</div>
      <div className="mt-2 flex">
        <input
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^0-9.]/g, ""))}
          className="h-11 w-full min-w-0 rounded-l-full border border-ink/25 bg-field-3/60 px-4 font-mono text-[14px] outline-none focus:border-ink"
          placeholder="0.0"
        />
        <button disabled={busy || !value} onClick={onSave} className={`${btn} rounded-r-full border border-l-0 border-ink/40 hover:bg-ink hover:text-washi`}>
          Set
        </button>
      </div>
    </div>
  );
}
