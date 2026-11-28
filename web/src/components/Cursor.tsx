"use client";

import { useEffect, useRef } from "react";

/**
 * A seal-ring that trails the pointer and opens over anything you can press.
 * The real cursor stays; this only adds weight. Mouse only, off for reduced motion.
 */
export function Cursor() {
  const ring = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || reduced) return;
    const r = ring.current!;
    const d = dot.current!;
    let x = -100,
      y = -100,
      rx = -100,
      ry = -100,
      scale = 1,
      target = 1,
      shown = false,
      raf = 0;

    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x = e.clientX;
      y = e.clientY;
      if (!shown) {
        rx = x;
        ry = y;
        shown = true;
        r.style.opacity = "1";
        d.style.opacity = "1";
      }
      const el = e.target as Element | null;
      const hot = el?.closest("a, button, [role=button], input, textarea, select, label, summary, [data-cursor]");
      target = hot ? (hot.matches("input, textarea") ? 0.6 : 1.9) : 1;
      r.dataset.hot = hot ? "1" : "0";
    };
    const leave = () => {
      shown = false;
      r.style.opacity = "0";
      d.style.opacity = "0";
    };
    const down = () => (target *= 0.8);
    const up = () => (target /= 0.8);

    const loop = () => {
      rx += (x - rx) * 0.2;
      ry += (y - ry) * 0.2;
      scale += (target - scale) * 0.18;
      r.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -50%) scale(${scale})`;
      d.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", leave);
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
    };
  }, []);

  return (
    <>
      <div
        ref={ring}
        aria-hidden
        data-hot="0"
        className="pointer-events-none fixed left-0 top-0 z-[100] h-8 w-8 rounded-full border border-shu/70 opacity-0 transition-[opacity,background-color,border-color] duration-300 data-[hot=1]:border-shu data-[hot=1]:bg-shu/10"
      />
      <div ref={dot} aria-hidden className="pointer-events-none fixed left-0 top-0 z-[100] h-1.5 w-1.5 rounded-full bg-shu opacity-0 transition-opacity duration-300" />
    </>
  );
}
