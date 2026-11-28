"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { TickerEvent } from "@/lib/events";

const MARK: Record<TickerEvent["kind"], { kanji: string; verb: string }> = {
  sealed: { kanji: "登", verb: "Sealed" },
  pressed: { kanji: "印", verb: "Pressed" },
  paid: { kanji: "払", verb: "Paid run" },
};

function ago(ms: number, now: number) {
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

/** A strip of what just happened on the registry, read from /api/events every half minute. */
export function useEvents() {
  const [events, setEvents] = useState<TickerEvent[] | null>(null);
  useEffect(() => {
    let live = true;
    const load = () =>
      fetch("/api/events")
        .then((r) => (r.ok ? r.json() : { events: [] }))
        .then((d: { events: TickerEvent[] }) => live && setEvents(d.events))
        .catch(() => live && setEvents([]));
    load();
    const t = setInterval(load, 30_000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, []);
  return events;
}

export function Ticker({ events, hidden }: { events: TickerEvent[]; hidden: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  // enough copies to fill a wide screen, then one more so the loop is seamless
  const row = events.length < 5 ? [...events, ...events, ...events] : events;
  const item = (e: TickerEvent, i: number, copy: number) => (
    <Link
      key={`${copy}-${i}`}
      href={e.href}
      tabIndex={copy ? -1 : 0}
      aria-hidden={copy ? true : undefined}
      className="group flex shrink-0 items-center gap-2 px-5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-washi/80 transition-colors hover:text-washi"
    >
      <span className="brush text-[13px] normal-case tracking-normal text-shu">{MARK[e.kind].kanji}</span>
      <span className="text-washi/60">{MARK[e.kind].verb}</span>
      <span className="font-sans text-[12px] font-semibold normal-case tracking-normal text-washi [font-stretch:110%] group-hover:text-stone">{e.name}</span>
      <span className={e.kind === "pressed" ? "text-stone" : ""}>{e.detail}</span>
      <span className="text-washi/55">{ago(e.at, now)}</span>
      <span aria-hidden className="ml-3 h-1 w-1 rounded-full bg-washi/20" />
    </Link>
  );
  return (
    <div
      className={`ticker fixed inset-x-0 top-0 z-[51] h-8 overflow-hidden bg-ink transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)] ${hidden ? "-translate-y-full" : ""}`}
      aria-label="Latest on the registry"
    >
      <span className="absolute inset-y-0 left-0 z-10 flex items-center gap-2 bg-ink pl-3 pr-4 font-mono text-[10px] uppercase tracking-[0.2em] text-washi sm:pl-5">
        <span className="ticker-dot h-1.5 w-1.5 rounded-full bg-shu" />
        Live
      </span>
      <div className="ticker-track flex h-full w-max items-center pl-20" style={{ animationDuration: `${Math.max(30, row.length * 7)}s` }}>
        {row.map((e, i) => item(e, i, 0))}
        {row.map((e, i) => item(e, i, 1))}
      </div>
    </div>
  );
}
