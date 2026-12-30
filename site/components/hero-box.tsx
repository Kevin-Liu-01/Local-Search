"use client";

import "./hero-box.css";
import type { CSSProperties } from "react";
import { InstallControl } from "@/components/install-control";
import { AGENTS, CheckIcon, ENGINES } from "@/components/icons";
import views from "@/lib/box-views.json";
import { useCopy } from "@/lib/use-copy";

type Spot = { left: number; top: number; width: number; height?: number };
const steps = ["Copy", "Paste", "Connect"];

// scripts/hero-box/render.mjs draws the box twice, wide and tall, and records where its parts sit in each picture.
function place(wide: Spot, tall: Spot) {
  const vars: Record<string, string> = {};
  for (const [name, spot] of [["w", wide], ["t", tall]] as const) {
    for (const key of ["left", "top", "width", "height"] as const) if (spot[key] !== undefined) vars[`--${name}-${key}`] = `${spot[key]}%`;
  }
  return vars as CSSProperties;
}

export function HeroBox() {
  const { state, runs, copy } = useCopy();
  const copied = state === "copied";
  return (
    <div className="hero-box" id="install" data-copied={copied} style={{ "--w-ratio": views.wide.ratio, "--t-ratio": views.tall.ratio } as CSSProperties}>
      <div className="hero-box__picture" aria-hidden="true" />
      <ul className="hero-box__agents" aria-label="Works with these agents">
        {AGENTS.map(({ name, Icon }, index) => (
          <li key={name} style={place(views.wide.plugs[index], views.tall.plugs[index])}><Icon size={28} /><span>{name}</span></li>
        ))}
      </ul>
      <div className="hero-box__part hero-box__glass" style={place(views.wide.screen, views.tall.screen)}>
        <InstallControl state={state} runs={runs} copy={copy} />
      </div>
      <div className="hero-box__part hero-box__readout" style={place(views.wide.side, views.tall.side)}>
        <p aria-hidden="true">{copied ? "Copied" : "Install"}</p>
        <ol aria-label="Install steps">
          {steps.map((step, index) => (
            <li key={step} data-state={copied ? (index === 0 ? "done" : index === 1 ? "next" : "idle") : index === 0 ? "next" : "idle"}>
              <span className="result-key">{copied && index === 0 ? <CheckIcon size={28} /> : index + 1}</span><span>{step}</span>
            </li>
          ))}
        </ol>
      </div>
      <ul className="hero-box__lamps" aria-label="Searches with these engines">
        {ENGINES.map(({ name, Icon }, index) => (
          <li key={name} style={{ ...place(views.wide.lamps[index], views.tall.lamps[index]), "--i": index } as CSSProperties}>
            {runs > 0 && <i key={runs} aria-hidden="true" />}
            <Icon size={26} /><span className="sr-only">{name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
