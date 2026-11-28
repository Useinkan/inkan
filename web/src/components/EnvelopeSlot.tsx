"use client";

import dynamic from "next/dynamic";

const ExamEnvelope = dynamic(() => import("./three/Envelope"), { ssr: false });

export function EnvelopeSlot(p: { open?: boolean; title: string; id: string; hash: string; className?: string }) {
  return <ExamEnvelope {...p} />;
}
