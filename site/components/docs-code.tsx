"use client";

import { CheckIcon, CopyIcon } from "@/components/icons";
import { useCopy } from "@/lib/use-copy";

export function DocsCode({ children, label = "Command" }: { children: string; label?: string }) {
  const { state, copy } = useCopy();
  return (
    <div className="docs-code">
      <div className="docs-code__bar">
        <span>{label}</span>
        <button type="button" data-copied={state === "copied"} onClick={() => copy(children)} aria-label={`Copy ${label.toLowerCase()}`}>
          <span className="copy-key__icon"><CopyIcon size={20} /><CheckIcon size={20} /></span>
          {state === "copied" ? "Copied" : "Copy"}
        </button>
      </div>
      <pre><code>{children}</code></pre>
      <span className={state === "failed" ? "docs-code__error" : "sr-only"} role="status">
        {state === "failed" ? "Could not copy. Select and copy the text above." : state === "copied" ? "Copied to clipboard." : ""}
      </span>
    </div>
  );
}
