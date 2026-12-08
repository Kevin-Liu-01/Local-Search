# Security

`local-search` controls a browser profile that may already be signed in to
your accounts. It works through the Chrome DevTools Protocol, or CDP, which can
reach that signed-in state. Treat the CDP endpoint as sensitive.

- Bind debugging endpoints to localhost only.
- Do not expose `--remote-debugging-port` on a public interface.
- Do not commit generated HAR, MHTML, HTML, screenshot, PDF or cookie output.
- Cookie values are redacted by default. Use `cookies list --show-values` only
  in a private terminal.
- `request` runs `fetch` inside the browser, so it can carry the browser's
  cookies and local storage credentials for the page's origin.

Choose the browser explicitly:

- `connect --existing` uses the opt-in debugging endpoint in Chrome 144+. You
  turn on `chrome://inspect/#remote-debugging` yourself and approve Chrome's
  prompt. The CLI reads `DevToolsActivePort` from the selected user-data
  directory. It never copies cookie databases or relaunches your everyday
  profile with flags. On macOS or Linux, a local helper keeps the approved
  connection open between CLI commands, so broad browser access stays open
  too. The helper never suppresses or bypasses Chrome's prompt. Every new
  connection, including a reconnect, needs Chrome's approval again. Run
  `lsearch disconnect` to end access. Chrome stays open and keeps its cookies.
  local-search never reopens a lost connection on its own.
- `connect --managed` and `launch` select a separate persistent profile in the
  local-search config directory. Its CDP endpoint listens on loopback. Sign in
  there only to accounts you want your agent to use.

Chrome 136+ ignores command-line debugging flags on its default profile. Do not
work around this by exporting credentials or weakening Chrome's security
settings. See [Chrome's configuration guide](https://developer.chrome.com/docs/devtools/agents/get-started/configuration).

local-search saves a browser choice only after a successful CDP round trip. If
the selected endpoint is missing, stale or unreachable, commands return
`browser_disconnected`. They never fall back to discovering or launching
another browser. An explicit `--cdp` lasts for one command. With no saved
choice, browser commands ask for one and never open Chrome on their own.

A first approval that times out returns `browser_approval_timeout`. An explicit
HTTP permission rejection returns `browser_approval_denied`. A handshake
failure with an unclear cause returns `browser_connection_failed`. That code
does not claim the user denied access.

Each search cache belongs to one browser session. local-search reads it only
after it confirms the connection. Ordinary page commands open or reuse a
background work tab. They never pick one of your personal tabs on their own.
`--target` and `tabs use` deliberately give control of a named tab.

CDP approval covers the whole browser. It does not approve sites one by one.
Signed-in page data that a command returns goes to the calling agent and may
reach its model provider. Only connect accounts you trust that agent with, and
only give it tasks you are allowed to do. To block future connections to your
everyday Chrome, turn off remote debugging in Chrome.

## Profiles and policies

Named profiles from `lsearch profile` separate browser choices. A separate
profile keeps logins apart. An agent connected to it cannot see your everyday
Chrome's tabs, cookies or history. Sign in there only to the accounts it needs.

Within a profile, `lsearch policy` sets site rules and tab access.

Site rules are a blocklist and an optional allowlist of domains or paths.
local-search checks them at each of these points:

- Before each navigation, and again where it ends. If a redirect or history
  move lands on a blocked page, local-search navigates the tab to
  `about:blank`.
- Before any command reads or acts on the current page.
- On `request` destinations and their final redirects.
- On `map` links.
- On `search --with-content` pages.
- On cookies.

Browser pages such as `chrome://`, extensions, DevTools and `view-source:` are
always off limits. Errors name only the site. They never show its path or
query.

With `policy tabs own`, commands may use only the tabs lsearch opened and the
tabs a person handed over with `tabs grant`. `tabs list` counts the other tabs
without describing them. By default, agents may use every tab.

These rules keep a cooperating agent on its task and stop mistaken or
prompt-injected commands. They are not a sandbox, because Chrome's approval
covers the whole browser. Any process running as your OS user can edit the
rules or reach the browser directly, and that includes an agent with shell
access. Use a separate profile when an agent must not reach an account at all.
Rules live in `profiles.json` and tab records in `tabs.json`, both in the
local-search config directory. Neither file stores page content.

## The everyday Chrome helper

The helper accepts no TCP or HTTP connections. Its Unix sockets have mode 0600
and sit inside a newly created local directory with mode 0700. Other OS users
and web pages cannot reach them. Other processes running as your OS user can
reach them, the same way they can run the CLI itself. Do not share that account
with programs you do not trust.

The helper lends its one Chrome connection to one command at a time. It remaps
request IDs, sends each command only its own page-session events and detaches
page sessions when the command exits. A late response cannot reach the next
command. The helper does not save page data, cookies, queries or protocol logs.
It starts with an empty environment. A process lock guards browser choice
changes.

If startup fails, or the parent process gives up before it saves the verified
choice, the helper exits. `disconnect` drops the connection without sending
`Browser.close`. It can end access while a command is still running. After a
helper or browser crash, you must reconnect explicitly. Managed profiles work
without this helper.

## Release checks

In an interactive terminal, the welcome text and setup commands can fetch
public version metadata from crates.io, or from registry.npmjs.org for the npm
bridge. These optional checks run outside the browser with the system `curl`.
They use HTTPS verification, no redirects, no `.curlrc`, a capped response size
and a two-second timeout. Each check sends a fixed User-Agent and the package
URL. It sends no queries, cookies, page content, account identifiers or browser
profile data. Like any network request, it shows the registry your IP address.
Proxy settings in your environment may apply.

Automatic checks use a daily local cache. They never install or run downloaded
code. They do not run in pipelines or CI. They also skip `--json` and `--pretty`
output and ordinary search and browser commands. Set
`LOCAL_SEARCH_NO_UPDATE_CHECK=1` to turn them off. `lsearch update-check` still
fetches release metadata when you run it. Update commands use fixed package
names. Registry text is untrusted and never goes into a shell command.
