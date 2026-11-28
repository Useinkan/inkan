"use client";

import dynamic from "next/dynamic";

const AgentSeal = dynamic(() => import("./three/AgentSeal"), { ssr: false });

export function AgentSealSlot({ kanji, className }: { kanji: string; className?: string }) {
  return <AgentSeal kanji={kanji} className={className} />;
}
