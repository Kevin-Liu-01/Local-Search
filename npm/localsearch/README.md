# localsearch

This is the npm package for [`local-search`](https://github.com/Kevin-Liu-01/Local-Search),
a local browser API for agents. It lets an agent search the web, read and
extract pages and act on sites through your everyday Chrome, with Chrome's
approval, or through a separate profile.

```sh
npm install -g @kevinliu01/localsearch
lsearch connect --existing
# Or choose a separate profile: lsearch connect --managed
lsearch "rust browser automation" --engine google --limit 5 --json
```

## How it works

Version 0.3.0 installs native `local-search` 0.3.0. Using your everyday Chrome
needs Chrome 144+ on macOS or Linux. Enable `chrome://inspect/#remote-debugging`,
then approve the connection. Later commands reuse that approved connection until
you run `lsearch disconnect` or the connection drops. An older existing-browser
setup needs one explicit reconnect after you upgrade. On Windows, use a separate
profile.

This package is a thin installer for the Rust CLI. When you install it, Cargo
installs the exact matching `local-search` crate inside the package. The package
then exposes these commands:

- `lsearch`, the preferred command
- `localsearch`, an npm-friendly alias
- `local-search`, a compatibility alias
- `local-browser`, a legacy alias

It needs Node.js 18+ and a working Rust and Cargo install. If `cargo --version`
fails, install Rust from [rustup.rs](https://rustup.rs).

If npm lifecycle scripts were turned off, install the native binary afterward:

```sh
npm rebuild @kevinliu01/localsearch
```

Read the [full documentation](https://github.com/Kevin-Liu-01/Local-Search#readme)
or visit the [website](https://localsearch.kevinliu.studio).

## License

MIT
