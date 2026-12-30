"use client";

import { useEffect, useState } from "react";
import { LocalSearchLogo } from "@/components/brand-logo";
import { CopyKey } from "@/components/install-control";
import { useInstaller } from "@/lib/install";
import { INSTALLERS } from "@/lib/install-commands";
import { useCopy } from "@/lib/use-copy";

// Shows once the hero's control has scrolled away and leaves again at the closing one and the footer, so one install control is always in reach.
export function InstallPill() {
  const [visible, setVisible] = useState(false);
  const { state, copy } = useCopy();
  const installer = useInstaller();
  const { shown, copied, paste } = INSTALLERS[installer];

  useEffect(() => {
    const controls = ["install", "install-end", "footer"].map((id) => document.getElementById(id)).filter((element) => element !== null);
    const inView = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => (entry.isIntersecting ? inView.add(entry.target) : inView.delete(entry.target)));
      setVisible(inView.size === 0 && window.scrollY > 0);
    });
    controls.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  return (
    <aside className="install-pill" data-shown={visible} inert={!visible} aria-label="Install local-search">
      <LocalSearchLogo />
      <code>{shown}</code>
      <CopyKey state={state} onPress={() => copy(copied)} label={installer === "agent" ? "Copy the setup prompt for your agent" : `Copy install command: ${shown}`} />
      <span className="sr-only" role="status">{state === "copied" ? paste : state === "failed" ? "Could not copy the command." : ""}</span>
    </aside>
  );
}
