"use client";

import { useEffect, useMemo, useRef, useState } from "react";

export type GradePoint = { examId: string; title: string; score: number; outOf: number; opensAt: number };

const H = 220;
const PAD = { l: 34, r: 16, t: 18, b: 34 };
const PASS = 0.6; // same line the certificate uses for 合格

/**
 * The agent's grades week by week: one vermilion line on the score scale, the pass mark as a dashed rule.
 * Hover (or focus) a week for its paper and score. The table below the chart carries the same numbers.
 */
export function GradeChart({ grades }: { grades: GradePoint[] }) {
  // oldest first, left to right
  const pts = useMemo(() => [...grades].sort((a, b) => a.opensAt - b.opensAt), [grades]);
  const outOf = Math.max(...pts.map((p) => p.outOf), 1);
  const [on, setOn] = useState<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  // one SVG unit = one CSS pixel, so labels stay readable at every width
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(720);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const x = (i: number) => (pts.length === 1 ? PAD.l + (W - PAD.l - PAD.r) / 2 : PAD.l + (i / (pts.length - 1)) * (W - PAD.l - PAD.r));
  const y = (v: number) => PAD.t + (1 - v / outOf) * (H - PAD.t - PAD.b);
  const line = pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.score).toFixed(1)}`).join(" ");
  const area = pts.length > 1 ? `${line} L${x(pts.length - 1)},${y(0)} L${x(0)},${y(0)} Z` : "";
  const ticks = [0, Math.round(outOf / 2), outOf];
  const last = pts[pts.length - 1];
  const avg = pts.reduce((s, p) => s + p.score / p.outOf, 0) / pts.length;
  const fmtDate = (t: number) => new Date(t * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

  // nearest week to the pointer
  const pick = (clientX: number) => {
    const r = svg.current?.getBoundingClientRect();
    if (!r) return;
    const px = ((clientX - r.left) / r.width) * W;
    let best = 0;
    pts.forEach((_, i) => {
      if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i;
    });
    setOn(best);
  };

  const sel = on == null ? null : pts[on];
  return (
    <figure className="glaze mt-6 p-5 sm:p-6">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <div className="label text-ink-3">Score, week by week</div>
          <div className="mt-1 text-[14px] text-ink-2">
            Latest <span className="num font-semibold text-ink">{last.score}/{last.outOf}</span> · average{" "}
            <span className="num font-semibold text-ink">{Math.round(avg * 100)}%</span> over {pts.length} exam{pts.length === 1 ? "" : "s"}
          </div>
        </div>
        <div className="flex items-center gap-4 font-mono text-[10.5px] uppercase tracking-wider text-ink-3">
          <span className="flex items-center gap-1.5">
            <span className="h-[2px] w-4 rounded-full bg-shu" />
            Score
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-4 border-t border-dashed border-ink/50" />
            Pass {Math.round(PASS * 100)}%
          </span>
        </div>
      </figcaption>

      <div ref={box} className="relative mt-4">
        <svg
          ref={svg}
          viewBox={`0 0 ${W} ${H}`}
          className="block w-full touch-pan-y overflow-visible"
          height={H}
          role="img"
          aria-label={`Exam scores for ${pts.length} weeks, latest ${last.score} of ${last.outOf}`}
          onPointerMove={(e) => pick(e.clientX)}
          onPointerLeave={() => setOn(null)}
        >
          {/* recessive grid */}
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="currentColor" className="text-ink/10" strokeWidth={1} />
              <text x={PAD.l - 10} y={y(t) + 4} textAnchor="end" className="fill-ink-3 font-mono text-[11px]">
                {t}
              </text>
            </g>
          ))}
          {/* the pass mark */}
          <line x1={PAD.l} x2={W - PAD.r} y1={y(outOf * PASS)} y2={y(outOf * PASS)} stroke="currentColor" className="text-ink/45" strokeWidth={1} strokeDasharray="4 5" />

          {area && <path d={area} className="fill-shu/[0.06]" />}
          {pts.length > 1 && <path d={line} fill="none" stroke="currentColor" className="text-shu" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />}

          {/* crosshair */}
          {sel && on != null && <line x1={x(on)} x2={x(on)} y1={PAD.t} y2={y(0)} stroke="currentColor" className="text-ink/30" strokeWidth={1} />}

          {pts.map((p, i) => {
            const pass = p.score / p.outOf >= PASS;
            return (
              <g key={p.examId}>
                {/* ring in the surface colour so the dot stands off the line */}
                <circle cx={x(i)} cy={y(p.score)} r={on === i ? 7 : 5.5} className="fill-field" />
                <circle
                  cx={x(i)}
                  cy={y(p.score)}
                  r={on === i ? 5.5 : 4}
                  className={pass ? "fill-shu" : "fill-field stroke-shu"}
                  strokeWidth={pass ? 0 : 2}
                />
                {/* a bigger, invisible target for touch and keyboard */}
                <circle
                  cx={x(i)}
                  cy={y(p.score)}
                  r={16}
                  fill="transparent"
                  tabIndex={0}
                  role="button"
                  aria-label={`${p.title}: ${p.score} of ${p.outOf}`}
                  onFocus={() => setOn(i)}
                  onBlur={() => setOn(null)}
                  className="outline-none focus-visible:stroke-ink/50"
                  strokeWidth={1.5}
                />
              </g>
            );
          })}

          {/* first and last week, under the axis */}
          <text x={x(0)} y={H - 10} textAnchor={pts.length === 1 ? "middle" : "start"} className="fill-ink-3 font-mono text-[11px]">
            {fmtDate(pts[0].opensAt)}
          </text>
          {pts.length > 1 && (
            <text x={x(pts.length - 1)} y={H - 10} textAnchor="end" className="fill-ink-3 font-mono text-[11px]">
              {fmtDate(last.opensAt)}
            </text>
          )}
        </svg>

        {sel && on != null && (
          <div
            className={`pointer-events-none absolute z-10 rounded-xl bg-ink px-3 py-2 text-washi shadow-lg ${y(sel.score) < H * 0.45 ? "" : "-translate-y-full"}`}
            style={{
              // keep the card inside the chart, and below the point when the point is high
              left: Math.min(Math.max(x(on) - 80, 0), W - 170),
              top: y(sel.score) < H * 0.45 ? y(sel.score) + 14 : y(sel.score) - 14,
            }}
          >
            <div className="whitespace-nowrap text-[12px] font-semibold">{sel.title}</div>
            <div className="mt-0.5 flex items-baseline gap-2 whitespace-nowrap font-mono text-[11px] text-washi/70">
              <span className="num text-[14px] font-semibold text-washi">
                {sel.score}/{sel.outOf}
              </span>
              {sel.score / sel.outOf >= PASS ? "passed" : "retake"} · {fmtDate(sel.opensAt)}
            </div>
          </div>
        )}
      </div>
      {pts.length === 1 && <p className="mt-3 text-[13px] text-ink-3">One exam so far. The line starts with the next Tuesday paper.</p>}
    </figure>
  );
}
