"use client";

import "./brainless.css";
import { useEffect, useRef } from "react";
import { ClaudeMessage } from "@/components/brainless/claude/claude-message";
import { ClaudeToolCall } from "@/components/brainless/claude/claude-tool-call";
import { CodexMessage } from "@/components/brainless/codex/codex-message";
import { CodexExec } from "@/components/brainless/codex/codex-exec";
import { CheckIcon, PlusIcon, TerminalIcon } from "@/components/icons";
import { traceJson, type SearchTrace } from "@/lib/traces";

export type DemoAgent = "claude" | "codex" | "cursor";

// Presentation only: browser-workflow owns the shared agent/browser timeline.
export function AgentSearchPanel({ agent, trace, command, stage, instant }: {
  agent: DemoAgent;
  trace: SearchTrace;
  command: string;
  stage: number;
  instant: boolean;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const complete = stage >= 4;
  const prompt = `Search for “${trace.query}” and return three results.`;
  const Message = agent === "claude" ? ClaudeMessage : CodexMessage;
  const progress = ["Reading your request…", "Running lsearch…", "Searching in local Chrome…", "Reading the search results…"][stage];
  const toolStatus = <span className="agent-tool-status"><span aria-hidden={complete}>Running in local Chrome…</span><span aria-hidden={!complete}>3 results · View JSON</span></span>;

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      if (!viewport.current) return;
      // Reserved result space must not pull the viewport into an empty area.
      viewport.current.scrollTop = stage >= 4 && !instant ? viewport.current.scrollHeight : 0;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [agent, stage, instant]);

  return (
    <div
      ref={viewport}
      className={`agent-screen agent-screen--${agent}`}
      data-instant={instant}
    >
      {agent === "cursor" ? (
        <>
          <div className="cursor-heading"><b>Local browser search</b><span>Agent · Auto</span></div>
          <div className="cursor-prompt">{prompt}</div>
          <p className="agent-reply">I’ll search with your local browser.</p>
        </>
      ) : (
        <>
          <Message role="user" className="agent-prompt">{prompt}</Message>
          <Message className="agent-reply">I’ll search with your local browser.</Message>
        </>
      )}

      <div className="agent-tool" style={{ visibility: stage >= 1 ? "visible" : "hidden" }} inert={stage < 1}>
        {agent === "claude" ? (
          <ClaudeToolCall tool="Bash" arg={command} result={toolStatus} status={complete ? "success" : "pending"}>
            {complete ? traceJson(trace) : undefined}
          </ClaudeToolCall>
        ) : agent === "codex" ? (
          <CodexExec command={command} result={toolStatus} status={complete ? "ok" : "run"}>
            {complete ? traceJson(trace) : undefined}
          </CodexExec>
        ) : (
          <div className="cursor-tool">
            <div><TerminalIcon size={20} /><b>Terminal</b><CheckIcon size={18} style={{ visibility: complete ? "visible" : "hidden" }} /></div>
            <pre>{command}</pre>
            <details inert={!complete}><summary>{toolStatus}<PlusIcon size={16} style={{ visibility: complete ? "visible" : "hidden" }} /></summary><pre>{traceJson(trace)}</pre></details>
          </div>
        )}
      </div>
      <div className="agent-outcome">
        <div className="agent-answer" style={{ visibility: complete ? "visible" : "hidden" }} inert={!complete}>
          <p>Found three results.</p>
          <ol>
            {trace.results.map((result) => (
              <li key={result.url}><span className="result-key" aria-hidden="true">{result.rank}</span><a href={result.url} target="_blank" rel="noreferrer"><b>{result.title}</b><span>{result.domain}</span></a></li>
            ))}
          </ol>
        </div>
        {!complete && <p className="agent-progress"><span aria-hidden="true" />{progress}</p>}
      </div>
    </div>
  );
}
