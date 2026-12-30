# local-search

local-search lets Claude Code, Codex, Cursor and other shell agents search the
web, read pages and use signed-in sites through your own Chrome. Your agent runs
`lsearch` and gets compact JSON or readable text back. There is no hosted
browser and no search API key.

[Documentation](https://localsearch.kevinliu.studio/docs) · [Agent reference](https://github.com/Kevin-Liu-01/Local-Search/blob/main/SKILL.md) · [crates.io](https://crates.io/crates/local-search) · [npm](https://www.npmjs.com/package/@kevinliu01/localsearch)

<a href="https://localsearch.kevinliu.studio"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Kevin-Liu-01/Local-Search/main/site/public/social/2026-12/hero-dark.webp"><img src="https://raw.githubusercontent.com/Kevin-Liu-01/Local-Search/main/site/public/social/2026-12/hero-light.webp" alt="Let your agent use your browser. The local-search box shows the command cargo install local-search." width="100%"></picture></a>

## See it work

<img src="https://raw.githubusercontent.com/Kevin-Liu-01/Local-Search/main/site/public/social/2026-12/demo.gif" alt="Demo in four steps: you ask for a Rust library that can drive a browser, your agent runs lsearch, your Chrome searches DuckDuckGo and the agent answers with three libraries" width="100%">

*This is a replay with its own timing. The search results are from July 21, 2026.
[Download the video](https://raw.githubusercontent.com/Kevin-Liu-01/Local-Search/main/site/public/social/2026-12/demo.mp4).*

## Install

```sh
cargo install local-search
```

Or install with npm, which needs Node.js 18+ and Rust with Cargo:

```sh
npm install -g @kevinliu01/localsearch
```

The current release is **0.4.0** on Cargo and npm. Its arm64 macOS binary is
1,355,968 bytes, or 1.36 MB. The
[0.4.0 release notes](https://github.com/Kevin-Liu-01/Local-Search/blob/main/docs/releases/0.4.0.md)
record how it was built and measured.

Both install the same Rust CLI, and it needs Chrome or Chromium.
`local-search` and `local-browser` still work as aliases for `lsearch`.

## Connect your browser

Choose one:

<img src="https://raw.githubusercontent.com/Kevin-Liu-01/Local-Search/main/site/public/social/2026-12/choice.webp" alt="Your own Chrome: your agent uses the sites you are signed in to, and Chrome asks you first. A separate profile: your agent gets its own Chrome with its own logins." width="100%">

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

<img src="https://raw.githubusercontent.com/Kevin-Liu-01/Local-Search/main/site/public/social/2026-12/speed.webp" alt="Median time per search: local-search 0.21 s, Exa 0.50 s, Brave Search 0.32 s, Tavily 1.18 s and Firecrawl 1.52 s. local-search was measured on December 30, 2026 and the paid APIs on July 21, 2026." width="100%">

local-search 0.4.0 was measured on December 30, 2026, with Bing and a
signed-out test Chrome on a busy Mac. The search APIs were measured on
July 21, 2026, and their prices are from that day.

| Tool | Measured | Median search | Tokens per result | API cost, 24 searches |
| --- | --- | ---: | ---: | ---: |
| **local-search 0.4.0** | December 30 | **211.7 ms** | **56.8** | **$0** |
| Exa | July 21 | 501.9 ms | 881.2 | $0.324 |
| Brave Search | July 21 | 322.0 ms | 108.6 | $0.120 |
| Tavily | July 21 | 1,184.4 ms | 259.5 | $0.192 |
| Firecrawl | July 21 | 1,520.8 ms | 74.8 | about $0.154 |

<img src="https://raw.githubusercontent.com/Kevin-Liu-01/Local-Search/main/site/public/social/2026-12/reading.webp" alt="96.0% less for your agent to read: 264.5 tokens from lsearch and 6,500 tokens for the whole page" width="100%">

- The local time is for searches with an empty cache. Two more runs gave
  149.5 ms and 350.8 ms. A cached search took 28.2 ms.
- For three results, the command and its JSON were 264.5 tokens. A snapshot of
  the same page was 6,500 tokens, so that is 96.0% less for the agent to read.
- 0.4.0 starts in 10.5 ms. 0.3.0 took 9.9 ms in the same test.
- Some APIs send longer snippets, which adds to their token counts. These runs
  do not score results, and some Bing results did not match the query.

[December results and method](https://github.com/Kevin-Liu-01/Local-Search/blob/main/benchmarks/search-2026-12-30.md)
· [July API results](https://github.com/Kevin-Liu-01/Local-Search/blob/main/benchmarks/hosted-search-2026-07-21.md)
· [September comparison with equal snippet lengths](https://github.com/Kevin-Liu-01/Local-Search/blob/main/benchmarks/search-2026-09-29.md)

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
