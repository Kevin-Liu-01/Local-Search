"use client";

import { InstallControl } from "@/components/install-control";
import { useCopy } from "@/lib/use-copy";

export function InstallPanel() {
  return <div className="install-panel" id="install-end"><InstallControl {...useCopy()} /></div>;
}
