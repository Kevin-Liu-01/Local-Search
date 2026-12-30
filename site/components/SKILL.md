---
name: site-components-skill
description: Interactive agent demos, browser workflow, setup/copy controls, and brand primitives.
---

# Local-Search / site/components

## Purpose
<!-- agent-docs:fill:purpose -->
Show the CLI-to-browser-to-output relationship using recognizable, readable UI.

## Mental model & key files
<!-- agent-docs:fill:model -->
browser-workflow plays three examples in four steps: request, command, browser, answer.
box places live parts on the rendered box; hero-box and browser-workflow use it.
plug is one agent on its spring, which swings when pressed.
install-control is the one Cargo/npm/Agent control; install-panel and install-pill reuse it.
browser-connection explains existing Chrome approval versus a persistent separate
profile, with visible commands and native setup disclosures.
solid lays pictures of metal letters over the words agent and browser in the headings.
icons and brand-logo own iconography (the logo's shape is in lib/logo.json); questions maps a picture to each FAQ question.
theme-toggle owns persisted light/dark selection and follows system changes only
until the visitor chooses a theme. lib/theme.ts initializes it before first paint.
site-header is shared by the homepage and docs, with Docs visible on mobile.
docs-code keeps commands selectable and copyable with success/failure feedback.
google-analytics loads GA4 with Consent Mode defaults, only on the production host
(the static export has no server to read VERCEL_ENV, so it checks the hostname).

## Patterns to follow / invariants
<!-- agent-docs:fill:patterns -->
Preserve keyboard semantics, reduced motion, readable states, fixed demo heights,
and completed server previews. The demo plays its examples once and says that it
is a replay. A tab plays its own example again.
Illustrations never access a visitor's browser credentials.

## Common tasks → first action
<!-- agent-docs:fill:tasks -->
When browser setup changes, update AGENT_PROMPT in lib/install-commands.ts and browser-connection together.
Test copied command text, state feedback, and mobile wrapping.
For theme changes, check both palettes, keyboard activation, reload persistence,
cross-tab sync, blocked storage, and the header at 320px. Run pnpm test.

## Gotchas
<!-- agent-docs:fill:gotchas -->
Do not replace collected SVGs with approximations. Never instruct agents to run
both browser-choice commands sequentially or silently recover in another profile.
