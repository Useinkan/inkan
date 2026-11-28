"use client";

import { useEffect } from "react";
import Link from "next/link";
import { GradeStamp } from "@/components/Seal";
import { IconArrow } from "@/components/Icons";

/** Something failed while reading a page: usually a chain or database that did not answer in time. */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = error instanceof Error && "digest" in error ? String((error as Error & { digest?: string }).digest ?? "") : "";
  return (
    <div className="mx-auto flex min-h-[70svh] max-w-[1320px] flex-col items-center justify-center px-5 pt-32 text-center sm:px-10">
      <GradeStamp label="中断" top="INTERRUPTED" bottom="NOTHING WAS LOST" size={132} tilt={-6} />
      <h1 className="display mt-8 text-[34px] sm:text-[48px]">The page could not be read just now.</h1>
      <p className="mt-3 max-w-[52ch] text-[16px] leading-relaxed text-ink-2">
        A chain or the database did not answer in time. Records on chain are untouched; trying again usually works.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => retry()}
          className="press group inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 text-[15px] font-medium text-washi hover:bg-shu"
        >
          Try again
          <IconArrow size={16} className="nudge" />
        </button>
        <Link href="/" className="press inline-flex h-12 items-center rounded-full px-6 text-[15px] font-medium ring-1 ring-ink/30 hover:bg-ink hover:text-washi">
          Home
        </Link>
      </div>
      {digest && <p className="mt-6 font-mono text-[11px] text-ink-3">ref {digest}</p>}
    </div>
  );
}
