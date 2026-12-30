"use client";

import { useEffect, useState } from "react";
import { LocalSearchLogo } from "@/components/brand-logo";
import { CopyKey } from "@/components/install-control";
import { useInstaller } from "@/lib/install";
import { INSTALL_COMMANDS } from "@/lib/install-commands";
import { useCopy } from "@/lib/use-copy";

// Shows once the hero's control has scrolled away and leaves again at the closing one, so one install control is always in reach.
export function InstallPill() {
  const [shown, setShown] = useState(false);
  const { state, copy } = useCopy();
  const command = INSTALL_COMMANDS[useInstaller()];

  useEffect(() => {
    const controls = ["install", "install-end"].map((id) => document.getElementById(id)).filter((element) => element !== null);
    const visible = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => (entry.isIntersecting ? visible.add(entry.target) : visible.delete(entry.target)));
      setShown(visible.size === 0 && window.scrollY > 0);
    });
    controls.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  return (
    <aside className="install-pill" data-shown={shown} inert={!shown} aria-label="Install local-search">
      <LocalSearchLogo />
      <code>{command}</code>
      <CopyKey state={state} onPress={() => copy(command)} label={`Copy install command: ${command}`} />
      <span className="sr-only" role="status">{state === "copied" ? "Command copied. Paste it in your terminal." : state === "failed" ? "Could not copy the command." : ""}</span>
    </aside>
  );
}
