#!/usr/bin/env python3
"""Tokens an agent reads for one search: lsearch JSON against a snapshot of the same results page.

Both sides count the visible command plus its stdout with o200k_base. Only counts and
public query strings are saved, never page content.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import platform
import statistics
import subprocess
import tempfile
from datetime import datetime, timezone
from pathlib import Path

from hosted_search import QUERIES
from local_ab import free_port, isolated_env
from search import blocked, call


def compare(rows, limit):
    good = [row for row in rows if row["limit"] == limit and row["ok"]]
    report = {"attempted": sum(row["limit"] == limit for row in rows), "usable": len(good)}
    if good:
        report.update(
            median_search_tokens=statistics.median(row["search_tokens"] for row in good),
            median_snapshot_tokens=statistics.median(row["snapshot_tokens"] for row in good),
            median_paired_reduction_percent=round(statistics.median(
                100 * (1 - row["search_tokens"] / row["snapshot_tokens"]) for row in good), 1))
    return report


def measure(binary, env, count, engine, query, limit):
    base = {"engine": engine, "query": query, "limit": limit}
    row, payload, raw = call(binary, ["search", query, "--engine", engine, "--limit", str(limit), "--json", "--no-cache"], env)
    if not row["ok"]:
        return {**base, "ok": False, "error": row["error"]}
    page = payload.get("search") or {}
    if page.get("blocked") is not False:
        return {**base, "ok": False, "error": "blocked_or_missing_blocked_flag"}
    results = page.get("results") or []
    row, snapshot, text = call(binary, ["snapshot"], env)
    if not row["ok"]:
        return {**base, "ok": False, "error": "snapshot_" + row["error"]}
    if snapshot["snapshot"].get("url") != page.get("url") or not results:
        return {**base, "ok": False, "error": "snapshot_of_another_page"}
    command = f'lsearch "{query}" --engine {engine} --limit {limit} --json\n'
    return {**base, "ok": True, "result_count": len(results),
            "snapshot_elements": len(snapshot["snapshot"]["elements"]),
            "search_tokens": count(command + raw), "snapshot_tokens": count("lsearch snapshot\n" + text)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--binary", type=Path, required=True)
    parser.add_argument("--engine", choices=["bing", "google", "brave", "duckduckgo"], default="bing")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    import tiktoken
    encoding = tiktoken.get_encoding("o200k_base")
    binary = args.binary.resolve()
    rows = []
    with tempfile.TemporaryDirectory(prefix="lsearch-context-") as temp:
        env, port = isolated_env(Path(temp)), free_port()
        setup, _, _ = call(binary, ["launch", "--headless", "--port", str(port)], env)
        try:
            for limit in (3, 10):
                for query in QUERIES:
                    if not setup["ok"] or any(blocked(row) for row in rows):
                        break
                    rows.append(measure(binary, env, lambda text: len(encoding.encode(text)), args.engine, query, limit))
                    print(f"{limit} results {query}: {rows[-1].get('error', 'ok')}", flush=True)
        finally:
            cleanup, _, _ = call(binary, ["cleanup", "--kill", "--port", str(port)], env)
    report = {
        "recorded_at": datetime.now(timezone.utc).isoformat(),
        "binary": {"version": subprocess.check_output([str(binary), "--version"], text=True).strip(),
                   "sha256": hashlib.sha256(binary.read_bytes()).hexdigest()},
        "environment": {"os": platform.system(), "machine": platform.machine(), "load_average_end": os.getloadavg()},
        "method": {"tokenizer": "o200k_base", "engine": args.engine, "planned": 2 * len(QUERIES),
                   "search": "visible command plus compact JSON stdout",
                   "snapshot": "lsearch snapshot of the same loaded results page at its default limit of 250 interactive elements",
                   "excluded": "screenshot image tokens",
                   "blocked_policy": "stop after the first blocked request; no retries or bypass",
                   "profile": "fresh isolated headless Chrome; no personal logins"},
        "setup": setup, "cleanup": cleanup,
        "summary": {str(limit): compare(rows, limit) for limit in (3, 10)}, "rows": rows}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps(report["summary"], indent=2))
    return 0 if cleanup["ok"] and len(rows) == 2 * len(QUERIES) and all(row["ok"] for row in rows) else 2


if __name__ == "__main__":
    raise SystemExit(main())
