"use client";

import { CheckIcon, CopyIcon } from "@/components/icons";
import { useCopy } from "@/lib/use-copy";

export function CopyCommand({ value }: { value: string }) {
  const { state, copy } = useCopy();
  return (
    <button type="button" className="copy-command" data-copied={state === "copied"} onClick={() => copy(value)} aria-label={`Copy command: ${value}`}>
      <code>{value}</code>
      <span className="copy-key__icon"><CopyIcon size={22} /><CheckIcon size={22} /></span>
      <span className="sr-only" role="status">{state === "copied" ? "Command copied" : state === "failed" ? "Could not copy the command" : ""}</span>
    </button>
  );
}
