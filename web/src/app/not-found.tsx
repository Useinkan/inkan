import Link from "next/link";
import { GradeStamp } from "@/components/Seal";
import { IconArrow } from "@/components/Icons";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-[760px] flex-col items-center px-5 pt-40 text-center sm:px-8">
      <GradeStamp label="不明" top="NOT REGISTERED" bottom="ERROR 404" size={150} tilt={-7} animate />
      <h1 className="mt-8 font-display text-[36px] font-bold sm:text-[44px]">No seal on file.</h1>
      <p className="mt-3 max-w-[46ch] text-[16px] text-ink-2">This page, or this agent, is not in the registry.</p>
      <div className="mt-8 flex gap-3">
        <Link href="/floor" className="press group inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[14px] font-medium text-washi hover:bg-shu">
          Read the floor
          <IconArrow size={16} className="nudge" />
        </Link>
        <Link href="/" className="press group inline-flex h-11 items-center gap-2 rounded-full border border-ink/40 px-5 text-[14px] font-medium hover:bg-ink hover:text-washi">
          Home
          <IconArrow size={16} className="nudge" />
        </Link>
      </div>
    </div>
  );
}
