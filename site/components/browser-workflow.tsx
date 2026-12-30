"use client";

import "./browser-workflow.css";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AgentSearchPanel, type DemoAgent } from "@/components/agent-playground-interactive";
import { ArrowLeftIcon, ChromeColorBrandIcon, ClaudeBrandIcon, CodexBrandIcon, CursorBrandIcon, DuckDuckGoBrandIcon, ENGINES, GlobeIcon, SearchIcon } from "@/components/icons";
import { traces } from "@/lib/traces";

const agents: { id: DemoAgent; label: string; icon: typeof ClaudeBrandIcon }[] = [
  { id: "claude", label: "Claude Code", icon: ClaudeBrandIcon },
  { id: "codex", label: "Codex", icon: CodexBrandIcon },
  { id: "cursor", label: "Cursor", icon: CursorBrandIcon },
];
const steps = ["Your agent gets the prompt", "Your agent runs lsearch", "Your browser searches", "lsearch returns JSON", "Your agent answers"];

function subscribeMotion(callback: () => void) {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}
const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function BrowserWorkflow() {
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [phase, setPhase] = useState(4);
  const [run, setRun] = useState(0);
  const [instant, setInstant] = useState(false);
  const [visible, setVisible] = useState(false);
  const [foreground, setForeground] = useState(true);
  const reduceMotion = useSyncExternalStore(subscribeMotion, prefersReducedMotion, () => true);
  const stage = reduceMotion ? 4 : phase;
  const agent = agents[active];
  const trace = traces[active];
  const command = `lsearch "${trace.query}" --engine duckduckgo --limit 3 --json`;

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.1 });
    observer.observe(element);
    const onVisibility = () => setForeground(!document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", onVisibility); };
  }, []);

  useEffect(() => {
    if (!visible || !foreground || reduceMotion) return;
    // Keyboard selections show the answer immediately, then rejoin the loop.
    const timers = instant ? [] : [
      window.setTimeout(() => setPhase(0), 0),
      window.setTimeout(() => setPhase(1), 180),
      window.setTimeout(() => setPhase(2), 380),
      window.setTimeout(() => setPhase(3), 750),
      window.setTimeout(() => setPhase(4), 1100),
    ];
    timers.push(window.setTimeout(() => {
      setPhase(0);
      setInstant(false);
      setActive((index) => (index + 1) % agents.length);
    }, 6000));
    return () => timers.forEach(window.clearTimeout);
  }, [active, run, visible, foreground, instant, reduceMotion]);

  function chooseAgent(index: number, keyboard = false) {
    setActive(index);
    setPhase(keyboard || reduceMotion ? 4 : 0);
    setInstant(keyboard || reduceMotion);
    setRun((value) => value + 1);
  }

  const done = stage >= 4;
  return (
    <div className="workflow" id="demo" ref={root} data-running={visible && foreground && !reduceMotion} aria-label="Simulated coding agent and local browser using recorded search results">
      <div className="workflow__machine" id="output" data-phase={stage} data-agent={agent.id} data-instant={instant || reduceMotion}>
        <div className={`agent agent--${agent.id}`}>
          <div className="agent-tabs" role="tablist" aria-label="Choose a coding agent">
            <span className="agent-tabs__thumb" aria-hidden="true" style={{ transform: `translateX(${active * 100}%)` }} />
            {agents.map((item, index) => {
              const Icon = item.icon;
              return <button
                key={item.id}
                type="button"
                role="tab"
                id={`agent-tab-${item.id}`}
                aria-controls="agent-panel"
                aria-label={item.label}
                aria-selected={active === index}
                tabIndex={active === index ? 0 : -1}
                onClick={(event) => chooseAgent(index, event.detail === 0)}
                onKeyDown={(event) => {
                  const next = event.key === "ArrowRight" ? (index + 1) % agents.length
                    : event.key === "ArrowLeft" ? (index + agents.length - 1) % agents.length
                    : event.key === "Home" ? 0 : event.key === "End" ? agents.length - 1 : null;
                  if (next === null) return;
                  event.preventDefault();
                  chooseAgent(next, true);
                  document.getElementById(`agent-tab-${agents[next].id}`)?.focus();
                }}
              ><Icon size={22} /><span>{item.id === "claude" ? <>Claude<span className="agent-tabs__more"> Code</span></> : item.label}</span></button>;
            })}
          </div>
          <div className="agent-panel" role="tabpanel" id="agent-panel" aria-labelledby={`agent-tab-${agent.id}`}>
            <AgentSearchPanel key={`${agent.id}-${run}`} agent={agent.id} trace={trace} command={command} stage={stage} instant={instant || reduceMotion} />
          </div>
          <div className="agent-foot"><span className="agent-status">{steps.map((step, index) => <span key={step} aria-hidden={stage !== index}>{step}</span>)}</span><span>Simulation</span></div>
        </div>

        <div className="readout" aria-hidden="true">
          <strong data-on={done}>{trace.latency}</strong>
          <span data-on={done}>3 results</span>
          <ol>{trace.results.map((result, index) => <li key={result.rank} data-on={stage >= 3} style={{ transitionDelay: stage >= 3 ? `${index * 90}ms` : "0ms" }}><span className="result-key">{result.rank}</span><i /><i /></li>)}</ol>
          <div className="readout__vents"><i /><i /><i /><i /></div>
        </div>

        <div className="browser">
          <div className="browser-bar"><ChromeColorBrandIcon size={26} /><span>Your browser</span></div>
          <div className="browser-address"><ArrowLeftIcon size={20} /><div><GlobeIcon size={18} /><span>{stage >= 2 ? "duckduckgo.com/?q=" + encodeURIComponent(trace.query) : "New tab"}</span></div></div>
          <div className="browser-page">
            <div className="browser-search"><DuckDuckGoBrandIcon size={28} /><span><span aria-hidden={stage < 2}>{trace.query}</span><span aria-hidden={stage >= 2}>Search the web</span></span><SearchIcon size={22} /></div>
            <div className="browser-content" key={trace.id}>
              {stage < 3 ? <p className="browser-wait">{stage < 2 ? "Waiting for lsearch." : "Searching DuckDuckGo."}</p> : (
                <ol className="browser-results">
                  {trace.results.map((result, index) => <li key={result.url} style={{ animationDelay: `${index * 70}ms` }}><span className="result-key" aria-hidden="true">{result.rank}</span><a href={result.url} target="_blank" rel="noreferrer"><span>{result.domain}</span><strong>{result.title}</strong><p>{result.snippet}</p></a></li>)}
                </ol>
              )}
            </div>
          </div>
        </div>
      </div>
      <div className="workflow__notes">
        <p>This demo replays search results recorded on July 21, 2026. The agent windows are from <a href="https://brainless.swerdlow.dev" target="_blank" rel="noreferrer">brainless</a>. Everything runs on your machine.</p>
        <ul className="engine-row" aria-label="Works with these search engines">{ENGINES.map(({ name, Icon }) => <li key={name}><Icon size={26} /><span className="sr-only">{name}</span></li>)}</ul>
      </div>
    </div>
  );
}
