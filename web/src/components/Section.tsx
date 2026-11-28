import type { ReactNode } from "react";

/** A page section with its kanji written top-to-bottom in the margin, like a ledger heading. */
export function Section({
  id,
  kanji,
  no,
  eyebrow,
  title,
  lead,
  children,
}: {
  id?: string;
  kanji: string;
  no: string;
  eyebrow: string;
  title: ReactNode;
  lead?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section id={id} className="mx-auto max-w-[1240px] scroll-mt-24 px-5 pt-24 sm:px-8 sm:pt-32">
      <div className="grid gap-6 md:grid-cols-[88px_1fr] md:gap-10">
        <div className="flex items-baseline gap-4 md:flex-col md:items-center md:gap-3 md:border-r md:border-ink/20 md:pr-8">
          <span className="font-mono text-[11px] tracking-[0.2em] text-ink-3">{no}</span>
          <span className="font-display text-[30px] font-extrabold leading-none text-shu md:tate md:text-[38px]">{kanji}</span>
        </div>
        <div className="min-w-0">
          <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-3">{eyebrow}</div>
          <h2 className="mt-3 max-w-[22ch] font-display text-[34px] font-bold leading-[1.08] tracking-[-0.01em] sm:text-[46px]">
            {title}
          </h2>
          {lead && <p className="mt-5 max-w-[58ch] text-[16px] leading-relaxed text-ink-2 sm:text-[17px]">{lead}</p>}
          {children && <div className="mt-12">{children}</div>}
        </div>
      </div>
    </section>
  );
}
