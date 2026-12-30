"use client";

import "./hero-box.css";
import { Box, plugSpot } from "@/components/box";
import { AGENTS, CheckIcon } from "@/components/icons";
import { InstallControl } from "@/components/install-control";
import { Plug } from "@/components/plug";
import { useCopy } from "@/lib/use-copy";

const steps = ["Copy", "Paste", "Connect"];

export function HeroBox() {
  const { state, runs, copy } = useCopy();
  const copied = state === "copied";
  return (
    <Box
      view="hero"
      id="install"
      className="hero-box"
      runs={runs}
      plugs={
        <ul aria-label="Works with these agents">
          {AGENTS.map(({ name, Icon }, index) => <Plug key={name} spot={plugSpot("hero", index)}><Icon size={28} /><span>{name}</span></Plug>)}
        </ul>
      }
      glass={<InstallControl state={state} runs={runs} copy={copy} />}
      readout={
        <ol aria-label="Install steps">
          {steps.map((step, index) => (
            <li key={step} data-state={copied ? (["done", "next", "idle"] as const)[index] : index === 0 ? "next" : "idle"}>
              <span className="result-key">{copied && index === 0 ? <CheckIcon size={28} /> : index + 1}</span><span>{step}</span>
            </li>
          ))}
        </ol>
      }
    />
  );
}
