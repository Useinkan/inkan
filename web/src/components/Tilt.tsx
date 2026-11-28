"use client";

import { useRef, type ReactNode } from "react";

/** A sheet you can tip toward the light: follows the pointer, with a moving sheen. */
export function Tilt({ children, className = "", max = 7 }: { children: ReactNode; className?: string; max?: number }) {
  const el = useRef<HTMLDivElement>(null);
  const sheen = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={el}
      className={`relative transition-transform duration-300 ease-out [transform-style:preserve-3d] ${className}`}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse" || !el.current) return;
        const r = el.current.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        el.current.style.transform = `perspective(1000px) rotateY(${x * max}deg) rotateX(${-y * max}deg) translateZ(0)`;
        if (sheen.current) {
          sheen.current.style.opacity = "1";
          sheen.current.style.background = `radial-gradient(420px circle at ${(x + 0.5) * 100}% ${(y + 0.5) * 100}%, rgba(255,255,255,0.35), transparent 60%)`;
        }
      }}
      onPointerLeave={() => {
        if (el.current) el.current.style.transform = "";
        if (sheen.current) sheen.current.style.opacity = "0";
      }}
    >
      {children}
      <div ref={sheen} className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 mix-blend-soft-light transition-opacity duration-300" />
    </div>
  );
}
