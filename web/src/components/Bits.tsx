"use client";

import { useState, useSyncExternalStore } from "react";
import { IconCheck, IconCopy } from "./Icons";

const tick = (cb: () => void) => {
  const t = setInterval(cb, 1000);
  return () => clearInterval(t);
};
const nowSeconds = () => Math.floor(Date.now() / 1000);
/** Unix seconds, ticking each second; null on the server so the first paint matches. */
function useNow(): number | null {
  return useSyncExternalStore(tick, nowSeconds, () => null);
}

export function Countdown({ to, className = "" }: { to: number; className?: string }) {
  const now = useNow();
  if (now == null) return <span className={`num ${className}`}>—d —:—:—</span>;
  const s = Math.max(0, to - now);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return (
    <span className={`num ${className}`} aria-live="off">
      {s === 0 ? "Open" : `${d}d ${p(h)}:${p(m)}:${p(sec)}`}
    </span>
  );
}

export function CopyText({ text, label, className = "" }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1400);
        });
      }}
      className={`press group inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider text-ink-2 ring-1 ring-ink/20 hover:bg-ink hover:text-washi ${done ? "!bg-shu !text-washi ring-shu" : ""} ${className}`}
    >
      {done ? <IconCheck size={14} /> : <IconCopy size={14} className="transition-transform duration-300 group-hover:-rotate-6" />}
      {done ? "Copied" : (label ?? "Copy")}
    </button>
  );
}

/** One split-flap digit: the old top half folds down over the new one. */
function FlipDigit({ d }: { d: string }) {
  const [s, setS] = useState({ cur: d, prev: d, k: 0 });
  if (s.cur !== d) setS({ cur: d, prev: s.cur, k: s.k + 1 });
  const turning = s.prev !== s.cur;
  return (
    <span className="flip" aria-hidden>
      <span className="flip-half flip-top">
        <span>{s.cur}</span>
      </span>
      <span className="flip-half flip-bottom">
        <span>{s.prev}</span>
      </span>
      {turning && (
        <>
          <span key={`f${s.k}`} className="flip-half flip-top flip-fold">
            <span>{s.prev}</span>
          </span>
          <span
            key={`l${s.k}`}
            className="flip-half flip-bottom flip-land"
            onAnimationEnd={() => setS((x) => ({ ...x, prev: x.cur }))}
          >
            <span>{s.cur}</span>
          </span>
        </>
      )}
    </span>
  );
}

/** Countdown on split-flap tiles: days, hours, minutes, seconds. */
export function FlipCountdown({ to, className = "" }: { to: number; className?: string }) {
  const now = useNow();
  const s = now == null ? null : Math.max(0, to - now);
  const p = (n: number) => String(n).padStart(2, "0");
  const parts: [string, string][] =
    s == null
      ? [["--", "days"], ["--", "hrs"], ["--", "min"], ["--", "sec"]]
      : [
          [p(Math.min(99, Math.floor(s / 86400))), "days"],
          [p(Math.floor((s % 86400) / 3600)), "hrs"],
          [p(Math.floor((s % 3600) / 60)), "min"],
          [p(s % 60), "sec"],
        ];
  const label = s == null ? "" : s === 0 ? "Open now" : `${parts.map(([v, u]) => `${v} ${u}`).join(", ")} until it opens`;
  return (
    <div className={`flex items-start gap-2 sm:gap-3 ${className}`} role="timer" aria-label={label}>
      {parts.map(([v, u], i) => (
        <div key={u} className="flex items-start gap-2 sm:gap-3">
          <div className="flex flex-col items-center">
            <div className="flex gap-[3px]">
              <FlipDigit d={v[0]} />
              <FlipDigit d={v[1]} />
            </div>
            <span className="label mt-2 text-ink-3">{u}</span>
          </div>
          {i < 3 && <span className="flip-colon">:</span>}
        </div>
      ))}
    </div>
  );
}
