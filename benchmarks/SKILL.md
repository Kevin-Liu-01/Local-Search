---
name: local-search-benchmarks
description: Benchmarks for local-search: live search runs, hosted-provider comparisons, local A/B and browser smoke checks, with the committed results the site and README cite. Read before running a benchmark or changing a published number.
---

# benchmarks/

- `README.md` holds the methodology and how to reproduce each comparison; the dated reports
  (`search-2026-12-30.md` for local-search, `hosted-search-2026-07-21.md` for the hosted APIs) are what the site cites.
- Runners: `search.py` (live release run, isolated Chrome, cold then warm cache), `hosted_search.py` (lsearch against
  hosted search APIs; needs `tiktoken`), `local_ab.py` (alternating A/B on owned empty profiles), `context.py`
  (search output against a snapshot of the same page), `browser_smoke.py`
  (live correctness on owned Chrome and synthetic localhost pages).
- `comparison.py` joins recorded results on query and depth and refuses unequal subsets. Compare like with like:
  record the query set, depth, token accounting, cache state, hardware and runtime, and the provider pricing date.
- `results/` is committed evidence. A new run adds a dated file; never rewrite an old one.
- Offline tests (`test_runners.py`, `test_search.py`, `test_context.py`, `tests/`) need no browser, network or keys.
- Keys come from the ignored `.env.bench.local` and are never printed or written; save only aggregate measurements and
  public query strings, never page content or authenticated responses.
