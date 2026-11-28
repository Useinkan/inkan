"use client";

import { useEffect, useRef, useState } from "react";
import { IconPause, IconPlay } from "./Icons";

/** The INKAN film: plays muted while on screen, pauses when it leaves. A custom control and a progress line. */
export function FilmPlayer({ src, poster, label }: { src: string; poster: string; label: string }) {
  const v = useRef<HTMLVideoElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [userPaused, setUserPaused] = useState(false);

  useEffect(() => {
    const el = v.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !reduced && !userPaused) el.play().catch(() => {});
        else if (!e.isIntersecting) el.pause();
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    let raf = 0;
    const tick = () => {
      if (bar.current && el.duration) bar.current.style.transform = `scaleX(${el.currentTime / el.duration})`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const on = () => setPlaying(!el.paused);
    el.addEventListener("play", on);
    el.addEventListener("pause", on);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      el.removeEventListener("play", on);
      el.removeEventListener("pause", on);
    };
  }, [userPaused]);

  const toggle = () => {
    const el = v.current;
    if (!el) return;
    if (el.paused) {
      setUserPaused(false);
      el.play().catch(() => {});
    } else {
      setUserPaused(true);
      el.pause();
    }
  };

  return (
    <div className="group relative h-full w-full">
      <video ref={v} className="block h-full w-full object-cover" src={src} poster={poster} muted loop playsInline preload="metadata" aria-label={label} />
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? "Pause the film" : "Play the film"}
        className="press absolute inset-0 flex items-end justify-start p-4 sm:p-5"
      >
        <span
          className={`flex h-12 w-12 items-center justify-center rounded-full bg-washi/85 text-ink shadow-[0_10px_30px_-10px_rgba(23,32,27,0.6)] backdrop-blur transition-all duration-500 group-hover:scale-105 ${
            playing ? "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100" : "opacity-100"
          }`}
        >
          {playing ? <IconPause size={18} /> : <IconPlay size={18} className="translate-x-[1px]" />}
        </span>
      </button>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-washi/20">
        <div ref={bar} className="h-full origin-left bg-shu" style={{ transform: "scaleX(0)" }} />
      </div>
    </div>
  );
}
