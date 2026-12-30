"use client";

import { useEffect, useRef, useState } from "react";

export type CopyState = "idle" | "copied" | "failed";

// Copies text and holds the result for a few seconds. `runs` counts the copies, so an answer can play again.
export function useCopy(holdMs = 3500) {
  const [state, setState] = useState<CopyState>("idle");
  const [runs, setRuns] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function copy(text: string) {
    window.clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
      setRuns((count) => count + 1);
      timer.current = window.setTimeout(() => setState("idle"), holdMs);
    } catch {
      setState("failed");
    }
  }
  return { state, runs, copy };
}
