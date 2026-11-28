"use client";

import { useEffect, useState } from "react";

/** Side contents for long pages: the section in view is inked vermilion, with a rail that fills as you read. */
export function Toc({ items }: { items: [id: string, label: string, kanji: string][] }) {
  const [on, setOn] = useState(items[0]?.[0]);
  useEffect(() => {
    const els = items.map(([id]) => document.getElementById(id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        const seen = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (seen) setOn(seen.target.id);
      },
      { rootMargin: "-20% 0px -65% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [items]);
  const at = Math.max(0, items.findIndex(([id]) => id === on));
  return (
    <nav aria-label="On this page" className="sticky top-32 flex gap-4">
      <div className="relative w-px bg-ink/15">
        <div
          className="absolute inset-x-0 top-0 bg-shu transition-[height] duration-500 ease-[cubic-bezier(.2,.8,.2,1)]"
          style={{ height: `${((at + 1) / items.length) * 100}%` }}
        />
      </div>
      <ol className="space-y-1">
        {items.map(([id, label, kanji]) => {
          const active = id === on;
          return (
            <li key={id}>
              <a
                href={`#${id}`}
                aria-current={active ? "true" : undefined}
                className={`group flex items-center gap-3 rounded-full py-1.5 pr-3 text-[13px] transition-colors ${active ? "text-ink" : "text-ink-3 hover:text-ink"}`}
              >
                <span className={`brush w-6 text-center text-[18px] transition-[color,transform] duration-500 ${active ? "scale-110 text-shu" : "text-ink/30 group-hover:text-shu/70"}`}>
                  {kanji}
                </span>
                <span className={active ? "font-semibold" : ""}>{label}</span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
