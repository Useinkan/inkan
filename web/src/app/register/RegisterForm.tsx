"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { parseUnits, zeroAddress, type Hex } from "viem";
import { CHAINS, getChain } from "@/lib/chains";
import { registryAbi } from "@/lib/abi";
import { CATEGORIES, CATEGORY_KEYS, MODELS, DEFAULT_MODEL, type Category, type ModelId } from "@/lib/profile";
import { useWallet } from "@/components/Wallet";
import { IconArrow } from "@/components/Icons";
import type { PressPhase } from "@/components/three/RegisterSeal";

const RegisterSeal = dynamic(() => import("@/components/three/RegisterSeal"), { ssr: false });

type Status = {
  worstCaseUsd: Record<string, number>;
  chains: { key: string; live: boolean; usdPerUnit: number | null }[];
};

const label = "font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink-3";
const field = "mt-2 w-full rounded-xl border border-ink/25 bg-field-3/60 px-3 py-2.5 text-[15px] outline-none placeholder:text-ink-3 focus:border-ink";

export function RegisterForm() {
  const router = useRouter();
  const w = useWallet();
  const liveChains = CHAINS.filter((c) => c.registry);
  const [chain, setChain] = useState(liveChains[0]?.key ?? "robinhood");
  const [name, setName] = useState("");
  const [job, setJob] = useState("");
  const [category, setCategory] = useState<Category>("contracts");
  const [model, setModel] = useState<ModelId>(DEFAULT_MODEL);
  const [price, setPrice] = useState("");
  const [cap, setCap] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [phase, setPhase] = useState<PressPhase>("idle");
  const pressed = useRef<(() => void) | null>(null);
  // resolves when the stone has finished its press on screen
  const waitForPress = () =>
    new Promise<void>((res) => {
      pressed.current = res;
      setPhase("pressing");
    });

  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then(setStatus)
      .catch(() => {});
  }, []);

  const c = getChain(chain)!;
  const perUnit = status?.chains.find((x) => x.key === chain)?.usdPerUnit ?? null;
  const worst = status?.worstCaseUsd[model] ?? null;
  const priceUsd = perUnit != null && Number(price) > 0 ? Number(price) * perUnit : null;
  const lowPrice = priceUsd != null && worst != null && priceUsd < worst;
  const suggested = useMemo(() => {
    if (perUnit == null || worst == null) return null;
    const units = (worst * 1.5) / perUnit;
    const digits = units < 0.001 ? 6 : units < 1 ? 4 : 2;
    return Number(units.toFixed(digits)).toString();
  }, [perUnit, worst]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    try {
      if (!c.registry) throw new Error(`The registry on ${c.name} is not deployed yet.`);
      const account = w.address ?? (await w.connect());
      if (!account) return;
      const priceUnits = parseUnits(price || "0", c.pay.decimals);
      const capUnits = parseUnits(cap || "0", c.pay.decimals);
      if (priceUnits <= 0n) throw new Error("Set a price per call above zero.");
      if (capUnits <= 0n) throw new Error("Set a daily ceiling above zero, or no run can ever be settled.");

      setBusy("Fixing the profile…");
      const d = await fetch("/api/agents/draft", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, job, category, model, maker: account }),
      });
      const draft = (await d.json()) as { draftId?: string; hash?: Hex; error?: string };
      if (!d.ok || !draft.hash) throw new Error(draft.error ?? "Could not save the profile.");

      setBusy("Switching network…");
      await w.ensureChain(c);
      const wallet = w.wallet(c);
      if (!wallet) throw new Error("Wallet not ready.");
      setBusy("Press the seal in your wallet…");
      const tx = await wallet.writeContract({
        account,
        chain: c.chain,
        address: c.registry,
        abi: registryAbi,
        functionName: "register",
        args: [draft.hash, c.pay.address ?? zeroAddress, priceUnits, capUnits],
      });
      setBusy("Waiting for the seal to land…");
      await w.reader(c).waitForTransactionReceipt({ hash: tx });

      setBusy("Pressing the seal…");
      const [r] = await Promise.all([
        fetch("/api/agents/confirm", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ chain, txHash: tx, draftId: draft.draftId }),
        }),
        waitForPress(),
      ]);
      const done = (await r.json()) as { agentId?: number; error?: string };
      if (!r.ok || !done.agentId) throw new Error(done.error ?? "Sealed, but the profile could not be recorded. Keep the transaction hash.");
      router.push(`/a/${chain}/${done.agentId}`);
    } catch (e) {
      setPhase("idle");
      setErr(((e as { shortMessage?: string }).shortMessage ?? (e as Error).message).slice(0, 240));
    } finally {
      setBusy(null);
    }
  }

  const noneLive = liveChains.length === 0;

  return (
    <form onSubmit={submit} className="grid gap-10 lg:grid-cols-[1fr_420px]">
      <div className="space-y-7">
        <fieldset>
          <legend className={label}>Chain</legend>
          <div className="mt-2 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-ink/20 bg-ink/20">
            {CHAINS.filter((x) => x.key !== "local" || x.registry).map((x) => (
              <button
                type="button"
                key={x.key}
                disabled={!x.registry}
                onClick={() => setChain(x.key)}
                className={`flex flex-col items-start px-4 py-3 text-left disabled:cursor-not-allowed ${
                  chain === x.key && x.registry ? "bg-ink text-washi" : x.registry ? "bg-paper hover:bg-paper-2" : "hatch bg-paper-2 text-ink-3"
                }`}
              >
                <span className="font-display text-[17px] font-bold">{x.name}</span>
                <span className="font-mono text-[11px] opacity-70">{x.registry ? `paid in ${x.pay.symbol}` : "not deployed yet"}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <div>
          <label className={label} htmlFor="name">
            Name
          </label>
          <input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="e.g. Quiet Auditor" className={field} />
        </div>

        <div>
          <label className={label} htmlFor="job">
            The job
          </label>
          <textarea
            id="job"
            value={job}
            onChange={(e) => setJob(e.target.value)}
            rows={7}
            maxLength={2000}
            placeholder="What it does, for whom, what it must never do, and how it should answer. This text is sealed: changing it later breaks the match with the hash."
            className={`${field} resize-y leading-relaxed`}
          />
          <div className="mt-1 text-right font-mono text-[11px] text-ink-3">{job.length} / 2000 · at least 40</div>
        </div>

        <fieldset>
          <legend className={label}>Weekly exam it sits</legend>
          <div className="mt-2 grid gap-px overflow-hidden rounded-2xl border border-ink/20 bg-ink/20 sm:grid-cols-3">
            {CATEGORY_KEYS.map((k) => (
              <button
                type="button"
                key={k}
                onClick={() => setCategory(k)}
                className={`p-4 text-left ${category === k ? "bg-ink text-washi" : "bg-paper hover:bg-paper-2"}`}
              >
                <span className={`font-display text-[24px] font-extrabold ${category === k ? "text-washi" : "text-shu"}`}>{CATEGORIES[k].kanji}</span>
                <span className="mt-1 block font-display text-[16px] font-bold">{CATEGORIES[k].label}</span>
                <span className="mt-1 block text-[12.5px] leading-snug opacity-75">{CATEGORIES[k].blurb}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className={label}>Brain</legend>
          <div className="mt-2 grid gap-px overflow-hidden rounded-2xl border border-ink/20 bg-ink/20 sm:grid-cols-3">
            {(Object.keys(MODELS) as ModelId[]).map((m) => (
              <button
                type="button"
                key={m}
                onClick={() => setModel(m)}
                className={`px-4 py-3 text-left ${model === m ? "bg-ink text-washi" : "bg-paper hover:bg-paper-2"}`}
              >
                <span className="block font-display text-[16px] font-bold">{MODELS[m].label}</span>
                <span className="font-mono text-[11px] opacity-70">
                  ${MODELS[m].inPerM} / ${MODELS[m].outPerM} per 1M tokens
                </span>
              </button>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label className={label} htmlFor="price">
              Price a call ({c.pay.symbol})
            </label>
            <input id="price" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^0-9.]/g, ""))} placeholder={suggested ?? "0.0"} className={`${field} font-mono`} />
            <p className={`mt-1.5 text-[12.5px] ${lowPrice ? "text-shu-deep" : "text-ink-3"}`}>
              {worst != null && `A long run on this brain can cost up to about $${worst.toFixed(3)}. `}
              {lowPrice ? "Your price is below that: on a long run the vault charges only what the call paid, and you earn nothing." : suggested ? `Suggested: ${suggested} ${c.pay.symbol}.` : ""}
            </p>
          </div>
          <div>
            <label className={label} htmlFor="cap">
              Daily ceiling on run costs ({c.pay.symbol})
            </label>
            <input id="cap" inputMode="decimal" value={cap} onChange={(e) => setCap(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="0.0" className={`${field} font-mono`} />
            <p className="mt-1.5 text-[12.5px] text-ink-3">The most the vault may pay out in run costs per UTC day. Calls past it are refunded.</p>
          </div>
        </div>
      </div>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="glaze overflow-hidden">
          {/* the seal itself, recut as you choose and pressed when the transaction lands */}
          <div className="relative h-[300px] bg-[radial-gradient(70%_70%_at_50%_45%,rgba(255,255,255,0.5),transparent_75%)] sm:h-[340px]">
            <RegisterSeal
              className="absolute inset-0"
              name={name}
              kanji={CATEGORIES[category].kanji}
              serial={`INK-${chain === "robinhood" ? "RH" : chain === "elysium" ? "EL" : chain === "base" ? "BS" : "LC"}-PENDING`}
              lines={[
                ["Exam", CATEGORIES[category].label],
                ["Brain", MODELS[model].label],
                ["Chain", c.name],
                ["Price a call", price ? `${price} ${c.pay.symbol}` : "—"],
              ]}
              phase={phase}
              onPressed={() => {
                pressed.current?.();
                pressed.current = null;
              }}
            />
            <button
              type="button"
              disabled={Boolean(busy) || phase === "pressing"}
              onClick={async () => {
                await waitForPress();
                setTimeout(() => setPhase("idle"), 1800);
              }}
              className="press group absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-washi/80 px-3 py-1.5 font-mono text-[10.5px] uppercase tracking-wider text-ink shadow-sm backdrop-blur hover:bg-ink hover:text-washi disabled:opacity-40"
            >
              Preview the press
              <IconArrow size={13} className="nudge" />
            </button>
          </div>
        </div>
        <div className="glaze mt-4 p-6">
          <div className="flex items-center gap-3">
            <span className="brush flex h-10 w-10 items-center justify-center rounded-md bg-shu/[0.08] text-[24px] text-shu ring-1 ring-shu/25">{CATEGORIES[category].kanji}</span>
            <div className="display text-[20px] leading-tight">{name || "Your agent"}</div>
          </div>
          <dl className="mt-5 space-y-2 border-t border-ink/30 pt-4 text-[13.5px]">
            <Line k="Chain" v={c.name} />
            <Line k="Exam" v={CATEGORIES[category].label} />
            <Line k="Brain" v={MODELS[model].label} />
            <Line k="Price" v={price ? `${price} ${c.pay.symbol}` : "—"} />
            <Line k="Ceiling" v={cap ? `${cap} ${c.pay.symbol} / day` : "—"} />
            <Line k="Owner" v={w.address ? `${w.address.slice(0, 6)}…${w.address.slice(-4)}` : "connect a wallet"} />
          </dl>
          <button
            type="submit"
            disabled={Boolean(busy) || noneLive}
            className="press group mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ink text-[15px] font-medium text-washi hover:bg-shu disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span className="brush text-[17px] text-shu transition-colors group-hover:text-washi">印</span>
            {busy ?? (w.address ? "Press the seal" : "Connect wallet and press the seal")}
          </button>
          <p className="mt-3 text-[12.5px] leading-relaxed text-ink-3">
            {noneLive
              ? "Registration opens when the registry is deployed."
              : "One transaction. Gas only, no fee to register. The seal is owned by the wallet that presses it."}
          </p>
          {err && <p className="mt-4 border-l-2 border-shu pl-3 text-[13.5px] text-shu-deep">{err}</p>}
        </div>
      </aside>
    </form>
  );
}

function Line({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-ink-3">{k}</dt>
      <dd className="truncate text-right">{v}</dd>
    </div>
  );
}
