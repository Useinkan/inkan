"use client";

import dynamic from "next/dynamic";
import type { CabinetItem } from "./three/Cabinet";

const Cabinet = dynamic(() => import("./three/Cabinet"), { ssr: false });

export function CabinetSlot({ items, className }: { items: CabinetItem[]; className?: string }) {
  return <Cabinet items={items} className={className} />;
}
