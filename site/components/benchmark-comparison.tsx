"use client";

import "./benchmark-comparison.css";
import { useState } from "react";
import { LocalSearchLogo } from "@/components/brand-logo";
import { BraveBrandIcon, ExaBrandIcon, FirecrawlBrandIcon, TavilyBrandIcon, PlusIcon, ArrowUpRightIcon } from "@/components/icons";

// Recorded July 21, 2026: benchmarks/hosted-search-2026-07-21.md.
const providers = [
  { name: "local-search", tokens: 53.4, latency: 148.7, cost: 0, costLabel: "$0", note: "No hosted API credits", icon: null },
  { name: "Exa", tokens: 881.2, latency: 501.9, cost: 0.324, costLabel: "$0.324", note: "", icon: ExaBrandIcon },
  { name: "Brave Search", tokens: 108.6, latency: 322.0, cost: 0.120, costLabel: "$0.120", note: "", icon: BraveBrandIcon },
  { name: "Tavily", tokens: 259.5, latency: 1184.4, cost: 0.192, costLabel: "$0.192†", note: "24 credits", icon: TavilyBrandIcon },
  { name: "Firecrawl", tokens: 74.8, latency: 1520.8, cost: 0.154, costLabel: "≈$0.154‡", note: "48 credits", icon: FirecrawlBrandIcon },
];
const metrics = {
  cost: { label: "API cost", value: "$0", unit: "for 24 requests", title: "API cost of 24 requests", description: "API charges at July 21, 2026 prices. Lower is better.", max: 0.35, maxLabel: "$0.35", valueUnit: "" },
  latency: { label: "Speed", value: "148.7", unit: "ms median", title: "Response time", description: "Median milliseconds per request. Lower is better.", max: 1600, maxLabel: "1,600 ms", valueUnit: "ms" },
  tokens: { label: "Context", value: "53.4", unit: "tokens / result", title: "Context per result", description: "Normalized tokens per result. Lower is better.", max: 900, maxLabel: "900 tokens", valueUnit: "tokens" },
};
type Metric = keyof typeof metrics;
const decimal = new Intl.NumberFormat("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function BenchmarkComparison() {
  const [metric, setMetric] = useState<Metric>("cost");
  const selected = metrics[metric];
  const keys = Object.keys(metrics) as Metric[];
  return (
    <section className="bench" id="benchmarks" aria-labelledby="bench-title">
      <div className="bench__board" id="compare">
        <h2 id="bench-title">How it compares with hosted search APIs</h2>
        <div className="bench-keys" role="group" aria-label="Choose a benchmark metric">
          {keys.map((key) => (
            <button key={key} type="button" aria-pressed={metric === key} aria-controls="benchmark-chart" onClick={() => setMetric(key)}>
              <span>{metrics[key].label}</span><strong>{metrics[key].value}</strong><span>{metrics[key].unit}</span>
            </button>
          ))}
        </div>
        <div className="bench-title"><h3>{selected.title}</h3><p>{selected.description}</p></div>
        <ol className="bench-bars" id="benchmark-chart" aria-label={selected.description}>
          {providers.map((provider, index) => {
            const Icon = provider.icon;
            const value = metric === "cost" ? provider.costLabel : decimal.format(provider[metric]);
            const comparison = metric === "cost" ? provider.note : index === 0 ? "Baseline" : `${decimal.format(provider[metric] / providers[0][metric])}× baseline`;
            return (
              <li key={provider.name} data-local={index === 0}>
                <span className="bench-bars__name">{Icon ? <span><Icon size={26} /></span> : <LocalSearchLogo />}<b>{provider.name}</b></span>
                <span className="bench-bars__track" aria-hidden="true"><i style={{ transform: `translateX(${(provider[metric] / selected.max) * 100 - 100}%)` }} /></span>
                <span className="bench-bars__value"><strong>{value}<span className="sr-only"> {selected.valueUnit}</span></strong>{comparison && <span>{comparison}</span>}</span>
              </li>
            );
          })}
        </ol>
        <p className="bench-scale" aria-hidden="true"><span>0</span><span>{selected.maxLabel}</span></p>
        <div className="bench-notes">
          <p>Each provider got the same 12 queries in 24 requests on July 21, 2026. The local median mixes cold and cached searches: <strong>384.5 ms cold, 6.5 ms cached.</strong></p>
          <p style={{ visibility: metric === "cost" ? "visible" : "hidden" }}>† Tavily: 24 credits × $0.008. ‡ Firecrawl: 48 credits at the Hobby plan rate of $16 per 5,000 credits. Firecrawl has no pay-as-you-go plan.</p>
        </div>
      </div>

      <div className="context">
        <div className="context__claim"><strong>96.5%</strong><h3>less agent context</h3><p>lsearch returns three results as JSON. A page snapshot returns the whole search page.</p></div>
        <div className="context__picture" role="img" aria-label="local-search command and JSON: 309 tokens. Interactive page snapshot: 8,760.5 tokens. 96.5 percent less visible agent context.">
          <div className="context__page"><b>8,760.5</b><span>tokens in a browser page snapshot</span></div>
          <div className="context__json"><i /><p><b>309</b><span>tokens in local-search JSON</span></p></div>
        </div>
        <p className="context__note">The areas are to scale. Both counts are text: the command with its JSON, and a text snapshot of the page.</p>
      </div>

      <details className="bench-method">
        <summary>How we measured<PlusIcon size={22} /></summary>
        <div>
          <p>The hosted comparison sent the same 12 queries to each tool at depths of 3 and 10 results. We normalized every response to one result schema and counted tokens with o200k_base. Prices are from July 21, 2026.</p>
          <p>local-search ran with its normal five-minute cache. Cold searches had a median of 384.5 ms and cached searches 6.5 ms, for a combined median of 148.7 ms. Other workloads will give other numbers.</p>
          <p>The context comparison covers 36 searches at a depth of three results. It counts the visible command and its JSON output against a compact interactive snapshot of the page. It does not count screenshot image tokens.</p>
          <p>In the hosted comparison, local-search returned the requested number of results for 24 of 24 requests. Tavily did for 17 of 24, and the other providers for 24 of 24.</p>
          <div className="bench-table" tabIndex={0} role="region" aria-label="Full benchmark data. Scroll sideways on small screens."><table><caption>Recorded July 21, 2026</caption><thead><tr><th scope="col">Provider</th><th scope="col">Tokens / result</th><th scope="col">Median (ms)</th><th scope="col">24-request usage</th></tr></thead><tbody>{providers.map((provider) => <tr key={provider.name}><th scope="row">{provider.name}</th><td>{decimal.format(provider.tokens)}</td><td>{decimal.format(provider.latency)}</td><td>{provider.costLabel}</td></tr>)}</tbody></table></div>
          <p>† Tavily: 24 credits at $0.008 per credit. ‡ Firecrawl: 48 credits at the Hobby plan rate, 48 × ($16 / 5,000). Firecrawl has no pay-as-you-go plan.</p>
        </div>
      </details>
      <div className="bench-links">
        <a className="button" href="https://github.com/Kevin-Liu-01/Local-Search/tree/main/benchmarks" target="_blank" rel="noreferrer">Read the methodology<ArrowUpRightIcon size={18} /></a>
        <a className="button" href="/social/local-search-benchmark.png" target="_blank" rel="noreferrer">Original graphic<ArrowUpRightIcon size={18} /></a>
        <a className="button" href="/benchmarks.json">Get the data<ArrowUpRightIcon size={18} /></a>
      </div>
    </section>
  );
}
