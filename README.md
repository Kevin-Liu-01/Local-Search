# local-search

local-search lets Claude Code, Codex, Cursor and other shell agents search the
web, read pages and use signed-in sites through your own Chrome. Your agent runs
`lsearch` and gets compact JSON or readable text back. There is no hosted
browser and no search API key.

[Documentation](https://localsearch.kevinliu.studio/docs) · [Agent reference](https://github.com/Kevin-Liu-01/Local-Search/blob/main/SKILL.md) · [crates.io](https://crates.io/crates/local-search) · [npm](https://www.npmjs.com/package/@kevinliu01/localsearch)

<a href="https://localsearch.kevinliu.studio"><img src="https://raw.githubusercontent.com/Kevin-Liu-01/Local-Search/main/site/public/social/2026-09/chrome-demo.gif?v=2026-09-30-clean" alt="Demo: an agent runs lsearch, Chrome loads the search results and structured results return to the terminal" width="100%"></a>

*The demo's timing is illustrated. [Download the video](https://raw.githubusercontent.com/Kevin-Liu-01/Local-Search/main/site/public/social/2026-09/chrome-demo.mp4).*

## Install

```sh
cargo install local-search
```

Or install with npm, which needs Node.js 18+ and Rust with Cargo:

```sh
npm install -g @kevinliu01/localsearch
```

The current release is **0.3.0** on Cargo and npm. Its arm64 macOS binary is
1,355,744 bytes, or 1.36 MB. The
[0.3.0 release notes](https://github.com/Kevin-Liu-01/Local-Search/blob/main/docs/releases/0.3.0.md)
record how it was built and measured.

Both install the same Rust CLI, and it needs Chrome or Chromium.
`local-search` and `local-browser` still work as aliases for `lsearch`.

## Connect your browser

Choose one:

**Use your existing logins.** In Chrome 144+, enable remote debugging at
`chrome://inspect/#remote-debugging`. Then run this command and approve Chrome's
connection prompt:

```sh
lsearch connect --existing
```

On macOS and Linux, later commands reuse that one approved connection. Your
logins stay in Chrome, and you never export cookies.

**Keep agent work separate.** Create a separate profile that keeps its own
logins, and sign in there to the sites your agent needs:

```sh
lsearch connect --managed
```

lsearch remembers your choice. If that browser disconnects, lsearch reports an
error and never switches to another one. To end access to your everyday Chrome
without closing it:

```sh
lsearch disconnect
```

## Use it

```sh
# Search the web
lsearch rust async cancellation

# Pick the engine and how many results you get
lsearch "rust async cancellation" --engine duckduckgo --limit 3

# Read a page as text or structured data
lsearch read https://docs.rs/tokio/latest/tokio/ --format markdown

# Read a signed-in page through the profile you chose
lsearch read https://www.linkedin.com/feed/ --format json

# List the page's interactive elements before you act on them
lsearch snapshot --limit 40
```

| Task | Command |
| --- | --- |
| Search with ranked titles, URLs and snippets | `lsearch "query"` |
| Search in a temporary tab that closes after the search | `lsearch "query" --new-tab` |
| Read a page | `lsearch read URL --format json` |
| Read in a temporary tab | `lsearch read URL --new-tab --format json` |
| Keep a new tab and return its `targetId` | `lsearch read URL --new-tab --keep-tab --format json` |
| Extract repeated fields | `lsearch extract SELECTOR --field name=SOURCE` |
| Map links on a site | `lsearch map URL --depth 1 --limit 20` |
| Act on a page | `lsearch snapshot`, then `click` or `fill` |
| Send a request with the browser's cookies | `lsearch request URL` |
| Capture a page | `lsearch screenshot`, `html` or `pdf` |

Run `lsearch COMMAND --help` for options. The
[command reference](https://github.com/Kevin-Liu-01/Local-Search/blob/main/SKILL.md)
also covers tabs, bounded reads, exports and error handling.

## Give it to your agent

It works with Claude Code, Codex, Cursor, OpenClaw and any agent that can run
shell commands. Give your agent the [agent reference](https://github.com/Kevin-Liu-01/Local-Search/blob/main/SKILL.md), then a task:

> Use lsearch with my connected browser. Research this topic and return a short
> summary with source links. Do not post, send messages or change settings.
> Ask before reconnecting or switching profiles.

Piped search output and `--json` use stable JSON. Progress stays on stderr.
Failures have a nonzero exit status and a structured error code.

For Google results wrapped in redirect links, local-search tries to return
the destination URL and domain. This can send additional requests to Google
in the selected browser. Unresolved links keep their original URL.

## Benchmarks

![July 21, 2026 median latency: local-search 148.7 ms, Exa 501.9 ms, Brave Search 322.0 ms, Tavily 1184.4 ms, Firecrawl 1520.8 ms. Local median mixes cold searches and cache hits. Cold median 384.5 ms, cached median 6.5 ms.](https://raw.githubusercontent.com/Kevin-Liu-01/Local-Search/main/site/public/social/2026-09/benchmark-july-speed.png?v=2026-09-30)

In the July 21 run, local-search had a **148.7 ms median** across cold searches
and cache hits. Cold searches alone had a median of **384.5 ms**, and cached
searches **6.5 ms**.

![July 21, 2026 context comparison: local-search 53.4, Exa 881.2, Brave Search 108.6, Tavily 259.5 and Firecrawl 74.8 median normalized tokens per result. Provider snippet lengths differ.](https://raw.githubusercontent.com/Kevin-Liu-01/Local-Search/main/site/public/social/2026-09/benchmark-july.png?v=2026-09-30)

The same run sent 12 queries at depths of 3 and 10 results, 24 requests per
provider. local-search used a median of **53.4 normalized tokens per result**.
Providers return different amounts of snippet or highlight text, so this chart
compares output size. It does not rank search quality.

[July results and settings](https://github.com/Kevin-Liu-01/Local-Search/blob/main/benchmarks/hosted-search-2026-07-21.md)
· [September comparison with a shared 120-character snippet cap](https://github.com/Kevin-Liu-01/Local-Search/blob/main/benchmarks/search-2026-09-29.md)

## Profiles and boundaries

Keep agents to the browser, sites and tabs you mean them to use.

```sh
# A separate profile has its own logins, history and cookies
lsearch profile create research
lsearch profile use research

# Block some sites, or allow only a few
lsearch policy block bank.com mail.google.com/mail
lsearch policy allow docs.rs github.com

# In your everyday Chrome, let agents use only the tabs they open
lsearch policy tabs own
lsearch tabs grant TARGET_ID     # share one of your own tabs
```

Each profile keeps its own rules, including `everyday`, `agent` and any profile
you create. lsearch checks the rules before every navigation, after redirects
and before any command reads the current page. A blocked site returns
`site_blocked`. A tab the agent may not use returns `tab_not_allowed`, and
`tabs list` only counts it. Browser pages such as `chrome://settings` are always
off limits. These rules keep an agent you trust on task. They are not a sandbox,
and the [security model](https://github.com/Kevin-Liu-01/Local-Search/blob/main/SECURITY.md)
explains why.

## Access and privacy

Browser work happens on your machine. Approving your everyday Chrome gives the
agent broad access to that Chrome session, so connect only agents you trust and
give each one a clear task. A separate profile keeps agent logins apart from
your everyday browsing.

Sites still control access. lsearch does not bypass logins, CAPTCHAs or site
restrictions. Cookie values are redacted unless you ask for them. The
[security model](https://github.com/Kevin-Liu-01/Local-Search/blob/main/SECURITY.md)
has the details.

local-search is [MIT licensed](https://github.com/Kevin-Liu-01/Local-Search/blob/main/LICENSE).
