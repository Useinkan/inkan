import { SealMark } from "./Seal";

/** While the chain is read: the seal presses again and again, and a sheet takes shape under it. */
export function PressLoader({ label = "Reading the chain" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="mx-auto flex min-h-[70svh] max-w-[1320px] flex-col items-center justify-center px-5 pt-32 sm:px-10">
      <div className="loader-stamp">
        <SealMark size={72} title="" />
      </div>
      <div className="loader-ring" aria-hidden />
      <div className="label mt-8 flex items-center gap-2 text-ink-3">
        {label}
        <span className="loader-dots" aria-hidden>
          <span>.</span>
          <span>.</span>
          <span>.</span>
        </span>
      </div>
      {/* the sheet being filled in */}
      <div aria-hidden className="mt-10 grid w-full max-w-[720px] gap-3">
        {[92, 64, 78].map((w, i) => (
          <div key={i} className="loader-line h-3 rounded-full bg-ink/[0.07]" style={{ width: `${w}%`, animationDelay: `${i * 0.15}s` }} />
        ))}
      </div>
    </div>
  );
}
