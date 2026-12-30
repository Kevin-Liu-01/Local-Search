"use client";

import "./benchmark-comparison.css";
import { useState } from "react";
import { LocalSearchLogo } from "@/components/brand-logo";
import { ArrowUpRightIcon, BraveBrandIcon, ExaBrandIcon, FirecrawlBrandIcon, PlusIcon, TavilyBrandIcon } from "@/components/icons";
import { HOSTED_DATE, LOCAL, LOCAL_DATE } from "@/lib/benchmarks";

const providers = [
  { name: "local-search", tokens: LOCAL.tokensPerResult, latency: LOCAL.coldMs, cost: 0, costLabel: "$0", icon: null },
  { name: "Exa", tokens: 881.2, latency: 501.9, cost: 0.324, costLabel: "$0.324", icon: ExaBrandIcon },
  { name: "Brave Search", tokens: 108.6, latency: 322.0, cost: 0.120, costLabel: "$0.120", icon: BraveBrandIcon },
  { name: "Tavily", tokens: 259.5, latency: 1184.4, cost: 0.192, costLabel: "$0.192", icon: TavilyBrandIcon },
  { name: "Firecrawl", tokens: 74.8, latency: 1520.8, cost: 0.154, costLabel: "≈$0.154", icon: FirecrawlBrandIcon },
];
const metrics = {
  cost: { label: "Cost", value: "$0", unit: "for 24 searches", description: "API cost of 24 searches. Lower is better.", max: 0.35 },
  latency: { label: "Speed", value: "0.21 s", unit: "per search", description: "Median time per search. Lower is better.", max: 1600 },
  tokens: { label: "Reading", value: "57", unit: "tokens per result", description: "Median tokens your agent reads per result. Some paid APIs send longer snippets.", max: 900 },
};
type Metric = keyof typeof metrics;
const keys = Object.keys(metrics) as Metric[];
const decimal = new Intl.NumberFormat("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const shown = (provider: (typeof providers)[number], metric: Metric) => metric === "cost" ? provider.costLabel : metric === "latency" ? `${(provider.latency / 1000).toFixed(2)} s` : whole.format(provider.tokens);

export function BenchmarkComparison() {
  const [metric, setMetric] = useState<Metric>("cost");
  const selected = metrics[metric];
  return (
    <section className="bench" id="benchmarks" aria-labelledby="bench-title">
      <div className="bench__board" id="compare">
        <h2 className="solid solid--silver" id="bench-title">Compared with paid search APIs</h2>
        <div className="bench-keys" role="group" aria-label="Choose what to compare">
          {keys.map((key) => (
            <button key={key} type="button" aria-pressed={metric === key} aria-controls="benchmark-chart" onClick={() => setMetric(key)}>
              <span>{metrics[key].label}</span><strong className={`solid solid--${metric === key ? "aqua" : "silver"}`}>{metrics[key].value}</strong><span>{metrics[key].unit}</span>
            </button>
          ))}
        </div>
        <ol className="bench-bars" id="benchmark-chart" aria-label={selected.description}>
          {providers.map((provider, index) => {
            const Icon = provider.icon;
            return (
              <li key={provider.name} data-local={index === 0}>
                <span className="bench-bars__name"><span>{Icon ? <Icon size={32} /> : <LocalSearchLogo />}</span><b>{provider.name}</b></span>
                <span className="bench-bars__track" aria-hidden="true"><i style={{ transform: `translateX(${(provider[metric] / selected.max) * 100 - 100}%)` }} /></span>
                <strong>{shown(provider, metric)}</strong>
              </li>
            );
          })}
        </ol>
        <p className="bench-note">{selected.description} local-search was measured on {LOCAL_DATE} and the paid APIs on {HOSTED_DATE}.</p>
      </div>

      <div className="context">
        <div className="context__claim"><strong className="solid solid--aqua">{LOCAL.lessContext}</strong><h3>less for your agent to read</h3></div>
        <div className="context__picture" role="img" aria-label={`A snapshot of the search page is ${whole.format(LOCAL.snapshotTokens)} tokens. The lsearch command and its answer are ${LOCAL.searchTokens} tokens. The areas are to scale.`}>
          <div className="context__page">
            <p><b>{whole.format(LOCAL.snapshotTokens)}</b><span>tokens for the whole page</span></p>
            <div className="context__lines">{Array.from({ length: 84 }, (_, index) => <i key={index} style={{ width: `${38 + ((index * 47) % 58)}%` }} />)}</div>
          </div>
          <div className="context__json"><i /><p><b>{LOCAL.searchTokens}</b><span>tokens from lsearch</span></p></div>
        </div>
      </div>

      <details className="bench-method">
        <summary>How we measured<PlusIcon size={22} /></summary>
        <div>
          <p>We ran 12 queries at 3 and 10 results through each tool. local-search {LOCAL.version} searched Bing on {LOCAL_DATE} in a fresh, signed-out Chrome. The paid APIs ran on {HOSTED_DATE}, and those numbers and prices are from that day.</p>
          <p>The local time is for searches with an empty cache, with a median of {LOCAL.coldMs} ms. A cached repeat takes {LOCAL.cachedMs} ms. The Mac was busy, and two more runs gave medians of 149.5 ms and 350.8 ms.</p>
          <p>Some paid APIs send longer snippets, which adds to their token counts. In a <a href="https://github.com/Kevin-Liu-01/Local-Search/blob/main/benchmarks/search-2026-09-29.md" target="_blank" rel="noreferrer">September test</a> with snippets capped at 120 characters, the paid APIs used 69 to 74 tokens per result and local-search used 55.</p>
          <p>These runs measure speed and size. They do not score results. Bing gave this signed-out test browser some results that did not match the query. Google, Brave and DuckDuckGo blocked it, so they are not in the numbers.</p>
          <p>The page comparison covers 12 searches with three results. It counts the command and its JSON against an lsearch snapshot of the same page. It leaves out screenshot image tokens.</p>
          <div className="bench-table" tabIndex={0} role="region" aria-label="Full benchmark data. Scroll sideways on small screens."><table><caption>local-search on {LOCAL_DATE}. Paid APIs on {HOSTED_DATE}.</caption><thead><tr><th scope="col">Tool</th><th scope="col">Tokens per result</th><th scope="col">Median (ms)</th><th scope="col">24 searches</th><th scope="col">Full result count</th></tr></thead><tbody>{providers.map((provider) => <tr key={provider.name}><th scope="row">{provider.name}</th><td>{decimal.format(provider.tokens)}</td><td>{decimal.format(provider.latency)}</td><td>{provider.costLabel}</td><td>{provider.name === "Tavily" ? "17 of 24" : "24 of 24"}</td></tr>)}</tbody></table></div>
          <p>Tavily is 24 credits at $0.008 each. Firecrawl is 48 credits at the Hobby plan rate of $16 per 5,000, because it has no pay-as-you-go plan.</p>
          <div className="bench-links">
            <a className="button" href="https://github.com/Kevin-Liu-01/Local-Search/tree/main/benchmarks" target="_blank" rel="noreferrer">Read the method<ArrowUpRightIcon size={18} /></a>
            <a className="button" href="/benchmarks.json">Get the data<ArrowUpRightIcon size={18} /></a>
          </div>
        </div>
      </details>
    </section>
  );
}
