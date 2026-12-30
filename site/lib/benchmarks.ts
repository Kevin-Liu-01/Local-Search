// Every number here comes from a committed file in benchmarks/results/. The method is in benchmarks/search-2026-12-30.md.
export const LOCAL_DATE = "December 30, 2026";
export const HOSTED_DATE = "July 21, 2026";
export const LOCAL = {
  version: "0.4.0",
  coldMs: 211.7,
  cachedMs: 28.2,
  tokensPerResult: 56.8,
  searchTokens: 264.5,
  snapshotTokens: 6500,
  lessContext: "96.0%",
  startupMs: 10.48,
} as const;
