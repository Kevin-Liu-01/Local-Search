"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { THEME_STORAGE_KEY, type Theme } from "@/lib/theme";

// Keeps a manual choice for this visit even if browser storage is unavailable.
let visitChoice: Theme | null = null;

function savedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null;
  }
}

function subscribe(callback: () => void) {
  const root = document.documentElement;
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const observer = new MutationObserver(callback);
  observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });

  function syncPreference() {
    root.dataset.theme = visitChoice ?? savedTheme() ?? (media.matches ? "dark" : "light");
  }
  function syncStorage(event: StorageEvent) {
    if (event.key !== THEME_STORAGE_KEY && event.key !== null) return;
    visitChoice = null;
    syncPreference();
  }
  media.addEventListener("change", syncPreference);
  window.addEventListener("storage", syncStorage);
  syncPreference();
  return () => {
    observer.disconnect();
    media.removeEventListener("change", syncPreference);
    window.removeEventListener("storage", syncStorage);
  };
}

const getTheme = (): Theme => document.documentElement.dataset.theme === "dark" ? "dark" : "light";
const getServerTheme = (): Theme => "light";

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, getTheme, getServerTheme);
  const maskId = `theme-eclipse-${useId()}`;
  const [animate, setAnimate] = useState(false);
  const label = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";

  function toggle() {
    const next = getTheme() === "dark" ? "light" : "dark";
    visitChoice = next;
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem(THEME_STORAGE_KEY, next); } catch { /* The toggle still works without persistence. */ }
  }

  return (
    <button
      type="button"
      className="round theme-toggle"
      data-animate={animate}
      onClick={(event) => {
        // Keyboard changes and the initial saved theme settle immediately.
        setAnimate(event.detail !== 0);
        toggle();
      }}
      aria-label={label}
      title={label}
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <mask id={maskId}><rect width="24" height="24" fill="white" /><circle className="theme-toggle__bite" cx="24" cy="2" r="7.5" fill="black" /></mask>
        <circle className="theme-toggle__disc" cx="12" cy="12" r="5" mask={`url(#${maskId})`} />
        <g className="theme-toggle__rays">{Array.from({ length: 8 }, (_, index) => <rect key={index} x="10.75" y="1" width="2.5" height="4" rx="1.25" transform={`rotate(${index * 45} 12 12)`} />)}</g>
      </svg>
    </button>
  );
}
