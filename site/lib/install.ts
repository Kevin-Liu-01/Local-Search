"use client";

import { useSyncExternalStore } from "react";
import type { Installer } from "@/lib/install-commands";

// One package manager choice for every install control on the page.
let choice: Installer = "cargo";
const listeners = new Set<() => void>();

export function chooseInstaller(next: Installer) {
  choice = next;
  listeners.forEach((notify) => notify());
}

export function useInstaller(): Installer {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    () => choice,
    () => "cargo",
  );
}
