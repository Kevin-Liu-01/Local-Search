import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { LOCAL } from "./benchmarks.ts";

const result = (name) => JSON.parse(readFileSync(new URL(`../../benchmarks/results/${name}.json`, import.meta.url), "utf8"));
const published = JSON.parse(readFileSync(new URL("../public/benchmarks.json", import.meta.url), "utf8")).current;

test("the site's local numbers match the recorded run", () => {
  const search = result("search-2026-12-30-run1");
  assert.equal(search.binary.version, `lsearch ${LOCAL.version}`);
  const { uncached, cached } = search.engines.bing;
  assert.equal(LOCAL.coldMs, Math.round(uncached.latency_ms.median * 10) / 10);
  assert.equal(LOCAL.cachedMs, Math.round(cached.latency_ms.median * 10) / 10);
  const three = result("context-2026-12-30").summary["3"];
  assert.equal(LOCAL.searchTokens, three.median_search_tokens);
  assert.equal(LOCAL.snapshotTokens, three.median_snapshot_tokens);
  assert.equal(LOCAL.lessContext, `${three.median_paired_reduction_percent.toFixed(1)}%`);
  assert.equal(LOCAL.tokensPerResult, Math.round(result("provider-runner-local-2026-12-30").summary.lsearch.normalized_tokens_per_result.median * 10) / 10);
});

test("benchmarks.json matches the site", () => {
  assert.equal(published.version, LOCAL.version);
  assert.equal(published.search.runs[0].empty_cache_median_ms, LOCAL.coldMs);
  assert.equal(published.search.runs[0].cached_median_ms, LOCAL.cachedMs);
  assert.equal(published.context.three_results.local_search_visible_tokens, LOCAL.searchTokens);
  assert.equal(published.normalized_tokens_per_result, LOCAL.tokensPerResult);
  assert.equal(published.startup.median_ms, LOCAL.startupMs);
});
