"use client";

import { useEffect, useState } from "react";

let booted = false;

/** The ink sheet that lifts off a page, on navigations only (the first load has the intro instead). */
export function InkWipe() {
  const [show] = useState(() => typeof window !== "undefined" && booted);
  useEffect(() => {
    booted = true;
  }, []);
  return show ? <div className="ink-wipe" aria-hidden /> : null;
}
