"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Section headings below the fold rise out of a mask as they scroll in.
 * Only headings that start offscreen are hidden first, so nothing on screen ever blinks.
 */
export function Reveals() {
  const path = usePathname();
  useEffect(() => {
    if (reduced()) return;
    const els = Array.from(document.querySelectorAll<HTMLElement>("main h2, main [data-reveal]")).filter(
      (el) => !el.closest(".no-reveal") && el.getBoundingClientRect().top > window.innerHeight * 0.92,
    );
    els.forEach((el) => el.classList.add("reveal"));
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add("is-in");
          io.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [path]);
  return null;
}

/** Counts every number in a string up from zero the first time it is seen, keeping its decimals. */
export function CountUp({ text, className = "" }: { text: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    const node = el?.firstChild;
    if (!el || !node || reduced()) return;
    const parts = text.split(/(\d+(?:\.\d+)?)/);
    if (parts.length < 2) return;
    const fmt = (p: string, k: number) => {
      const dec = p.split(".")[1]?.length ?? 0;
      const v = parseFloat(p) * k;
      return dec ? v.toFixed(dec) : String(Math.round(v)).padStart(p.length > 1 && p.startsWith("0") ? p.length : 0, "0");
    };
    let raf = 0;
    let t0 = 0;
    const tick = (now: number) => {
      if (!t0) t0 = now;
      const k = Math.min(1, (now - t0) / 1200);
      const e = 1 - Math.pow(1 - k, 3);
      node.nodeValue = parts.map((p, i) => (i % 2 ? fmt(p, e) : p)).join("");
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      node.nodeValue = text;
    };
  }, [text]);
  return (
    <span ref={ref} className={className}>
      {text}
    </span>
  );
}
