"use client";

import { useState, type ReactNode } from "react";

const agents = [
  { name: "Claude Code", asset: "claude", monochrome: false },
  { name: "Codex", asset: "codex", monochrome: true },
  { name: "Cursor", asset: "cursor-mono", monochrome: true },
  { name: "OpenClaw", asset: "openclaw", monochrome: false },
];

export function HeroAgentSwitch({ children }: { children: ReactNode }) {
  const [selected, setSelected] = useState(0);
  const [instant, setInstant] = useState(true);
  const current = agents[selected];
  const next = agents[(selected + 1) % agents.length];

  return (
    <g className="hero-iso-agent" data-agent={current.name} data-instant={instant}>
      <g aria-hidden="true">
        {children}
        <g transform="matrix(.866 .5 -.866 .5 190 319)">
          {agents.map((agent, index) => (
            <image
              key={agent.name}
              className={`hero-iso-agent__mark${agent.monochrome ? " hero-iso-agent__mark--light" : ""}`}
              href={`/brand/${agent.asset}.svg`}
              width="64"
              height="64"
              style={{ opacity: index === selected ? 1 : 0 }}
            />
          ))}
        </g>
        <polygon className="hero-iso-agent__focus" points="84,357 211,284 306,339 316,345 316,421 284,440 179,486 84,431" />
      </g>
      <foreignObject x="84" y="284" width="232" height="202">
        <button
          className="hero-agent-switch"
          type="button"
          aria-label={`Agent: ${current.name}. Switch to ${next.name}`}
          title={`Switch to ${next.name}`}
          onClick={(event) => {
            setInstant(event.detail === 0);
            setSelected((index) => (index + 1) % agents.length);
          }}
        />
      </foreignObject>
    </g>
  );
}
