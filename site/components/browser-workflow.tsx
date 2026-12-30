"use client";

import "./browser-workflow.css";
import { Fragment, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Box, plugSpot } from "@/components/box";
import { AGENTS, ChromeColorBrandIcon, CheckIcon, ENGINES, GlobeIcon, LockIcon, SearchIcon } from "@/components/icons";
import { Plug } from "@/components/plug";
import { traces } from "@/lib/traces";

const search = traces[0];
// The value of --engine and the site it opens, in the order of ENGINES. The results were recorded on DuckDuckGo.
const engines = [
  { flag: "google", site: "google.com" },
  { flag: "bing", site: "bing.com" },
  { flag: "brave", site: "search.brave.com" },
  { flag: "duckduckgo", site: "duckduckgo.com" },
];
const RECORDED = 3;
const SEARCH = 0;
const invoices = [
  { name: "Blue Harbor", amount: "$1,180", state: "Paid" },
  { name: "Juniper Studio", amount: "$420", state: "Overdue" },
  { name: "Pine & Co", amount: "$96", state: "Overdue" },
  { name: "Maple Street", amount: "$260", state: "Paid" },
];
const services = ["An I/O event loop, called the driver", "A scheduler to execute tasks", "A timer for scheduling work"];

type Demo = { id: string; tab: string; agent: number; ask: string; command: string[]; count: string; unit: string; does: string; address: string; page: (engine: number) => ReactNode; answer: ReactNode };
const demos: Demo[] = [
  {
    id: "search",
    tab: "Web search",
    agent: 0,
    ask: "Find me a Rust library that can drive a browser.",
    command: ["lsearch", `"${search.query}"`],
    count: "3",
    unit: "results",
    does: "Your Chrome searches",
    address: "",
    page: (engine) => (
      <>
        <p className="page-search">{ENGINES[engine].Icon({ size: 30 })}<span>{search.query}</span><SearchIcon size={22} /></p>
        <ol className="page-results">
          {search.results.map((result) => <li key={result.url} data-pick><span className="result-key" aria-hidden="true">{result.rank}</span><a href={result.url} target="_blank" rel="noreferrer"><strong>{result.title}</strong><span>{result.domain}</span></a></li>)}
        </ol>
      </>
    ),
    answer: <>Try <b>browser_automation</b>, <b>browser-use-rs</b> or <b>rustwright</b>.</>,
  },
  {
    id: "read",
    tab: "Read a page",
    agent: 1,
    ask: "What does the Tokio runtime do?",
    command: ["lsearch read", "https://docs.rs/tokio/latest/tokio/runtime/"],
    count: "1",
    unit: "page",
    does: "Your Chrome opens the page",
    address: "docs.rs/tokio/latest/tokio/runtime",
    page: () => (
      <>
        <p className="page-title">tokio::runtime</p>
        <i className="page-line" />
        <ul className="page-marked">{services.map((service) => <li key={service} data-pick>{service}</li>)}</ul>
        <i className="page-line page-line--short" />
      </>
    ),
    answer: <>It runs async Rust programs. You get an <b>I/O driver</b>, a <b>task scheduler</b> and a <b>timer</b>.</>,
  },
  {
    id: "signed-in",
    tab: "Your logins",
    agent: 2,
    ask: "Which invoices are overdue?",
    command: ["lsearch read", "https://billing.example.com/invoices"],
    count: "1",
    unit: "page",
    does: "Your Chrome is already signed in",
    address: "billing.example.com/invoices",
    page: () => (
      <>
        <p className="page-title">Invoices<span><CheckIcon size={18} />Signed in</span></p>
        <ul className="page-rows">{invoices.map(({ name, amount, state }) => <li key={name} data-pick={state === "Overdue" || undefined}><b>{name}</b><span>{amount}</span><em>{state}</em></li>)}</ul>
      </>
    ),
    answer: <>Two are overdue: <b>Juniper Studio</b> for $420 and <b>Pine &amp; Co</b> for $96.</>,
  },
];

// Asked, command on the glass, page in the browser, result in the box, answer. Presentation timing, not measured speed.
const beats = [700, 1000, 1200, 800];
const HOLD = 4600;
const LAST = beats.length;

function subscribeMotion(callback: () => void) {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}
const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const Step = ({ n, children }: { n: number; children: ReactNode }) => <p className="demo-step"><span aria-hidden="true">{n}</span>{children}</p>;

export function BrowserWorkflow() {
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [phase, setPhase] = useState(LAST);
  const [playing, setPlaying] = useState(false);
  const [touring, setTouring] = useState(true);
  const [engine, setEngine] = useState(RECORDED);
  const reduceMotion = useSyncExternalStore(subscribeMotion, prefersReducedMotion, () => true);
  const demo = demos[active];
  const agent = AGENTS[demo.agent];
  const searching = active === SEARCH;
  const run = searching ? `${demo.id}-${engine}` : demo.id;
  const command = searching ? [...demo.command, `--engine ${engines[engine].flag}`] : demo.command;

  // The three examples play once when the demo is first seen. After that a tab plays its own example and an engine plays the search.
  useEffect(() => {
    if (!root.current || reduceMotion) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      setPhase(0);
      setPlaying(true);
    }, { threshold: 0.35 });
    observer.observe(root.current);
    return () => observer.disconnect();
  }, [reduceMotion]);

  useEffect(() => {
    if (!playing || reduceMotion) return;
    const timer = window.setTimeout(() => {
      if (phase < LAST) setPhase(phase + 1);
      else if (touring && active < demos.length - 1) {
        setActive(active + 1);
        setPhase(0);
      } else setPlaying(false);
    }, phase < LAST ? beats[phase] : HOLD);
    return () => window.clearTimeout(timer);
  }, [playing, phase, active, touring, reduceMotion]);

  function choose(index: number) {
    setTouring(false);
    setActive(index);
    setPhase(reduceMotion ? LAST : 0);
    setPlaying(!reduceMotion);
  }

  function searchWith(index: number) {
    setEngine(index);
    choose(SEARCH);
  }

  return (
    <div className="demo" id="demo" ref={root}>
      <div className="demo-tabs" role="tablist" aria-label="Choose an example">
        <span className="demo-tabs__thumb" aria-hidden="true" style={{ transform: `translateX(${active * 100}%)` }} />
        {demos.map((item, index) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={`demo-tab-${item.id}`}
            aria-controls="output"
            aria-selected={active === index}
            tabIndex={active === index ? 0 : -1}
            onClick={() => choose(index)}
            onKeyDown={(event) => {
              const move = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: demos.length - 1 }[event.key];
              if (move === undefined) return;
              event.preventDefault();
              const next = (move + demos.length) % demos.length;
              choose(next);
              document.getElementById(`demo-tab-${demos[next].id}`)?.focus();
            }}
          >{item.tab}</button>
        ))}
      </div>

      <div className="demo-stage" id="output" role="tabpanel" aria-labelledby={`demo-tab-${demo.id}`} data-phase={reduceMotion ? LAST : phase}>
        <div>
          <div className="demo-ask">
            <Step n={1}>You ask</Step>
            <p className="demo-bubble" key={demo.id}>{demo.ask}</p>
          </div>

          <div className="demo-box">
            <Step n={2}>Your agent runs lsearch</Step>
            <Box
              view="demo"
              runs={phase >= 2 && searching && !reduceMotion ? 1 : 0}
              lit={searching ? engine : undefined}
              onEngine={searchWith}
              plugs={
                <ul aria-label="Agents">
                  {AGENTS.map(({ name, Icon }, index) => <Plug key={name} on={index === demo.agent} spot={plugSpot("demo", index)}><Icon size={30} /><span className="sr-only">{name}{index === demo.agent && ", in use"}</span></Plug>)}
                </ul>
              }
              glass={<code key={run}>{command.map((part) => <Fragment key={part}><span>{part.split(/(?<=\/)/).map((piece, index) => <Fragment key={index}>{piece}<wbr /></Fragment>)}</span> </Fragment>)}</code>}
              readout={<p><strong>{demo.count}</strong>{demo.unit}</p>}
            />
          </div>
        </div>

        <div>
          <div className="demo-chrome">
            <Step n={3}>{demo.does}</Step>
            <div className="demo-window">
              <p className="demo-window__bar"><ChromeColorBrandIcon size={32} /><span>{demo.id === "signed-in" ? <LockIcon size={18} /> : <GlobeIcon size={18} />}<b>{searching ? engines[engine].site : demo.address}</b></span></p>
              <div className="demo-page" key={run}>{demo.page(engine)}</div>
            </div>
          </div>

          <div className="demo-answer">
            <Step n={4}>You get the answer</Step>
            <p className="demo-bubble demo-bubble--answer"><span className="demo-bubble__who"><agent.Icon size={30} /></span><span>{demo.answer}</span><i aria-hidden="true"><i /><i /><i /></i></p>
          </div>
        </div>
        <p className="demo-note">This is a replay with its own timing. The search results were recorded on DuckDuckGo on July 21, 2026 and are the same for every engine. The page is from December 30, 2026. The invoices are made up.</p>
      </div>
    </div>
  );
}
