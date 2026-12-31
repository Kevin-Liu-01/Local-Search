# local-search website design contract

This document is the source of truth for the look, interaction, copy and
implementation of `site/`. It applies the product principles in the root
`AGENTS.md` to the website. When a new component or a design trend conflicts
with it, keep this system unless the direction is being changed on purpose.

## Product thesis

The browser on the developer's machine is the product asset. local-search is a
local browser API for agents: one CLI for searching the web, reading pages,
extracting records, interacting with sites and using sessions in the Chrome
profile the user explicitly chooses. It connects an agent command to that
browser. It is not a search engine, a hosted browser or a network proxy.

A visitor should understand that in seconds, install it from the first screen,
and find the evidence further down.

## The idea: the box is the site

The local-search box is a machine with a glass front, engine lamps, a readout
tower and four sockets for agents. The hero shows the whole box with the real
install control on its glass. Every section below is another panel of the same
machine.

1. **Installing comes first.** The Copy key on the glass is the largest and
   brightest control on the page. Cargo, npm and Agent are the three ways to
   install and all sit on the glass, so the hero has no other buttons. An install
   control is always in reach: the hero, then the floating pill, then the closing
   panel.
2. **One picture per plate.** Each section is a large solid plate with its own
   color and one large picture that explains it. Text supports the picture.
3. **The box is solid and the controls are flat.** Only the box, the metal logo
   and the words agent and browser in a heading have depth. Buttons, tabs,
   commands, other headings and disclosures never get bevels, screws, textures or
   fake depth.
4. **Show the real mechanism.** Commands, results, engines, sites and recorded
   measurements are the subject. Do not add abstract art.
5. **Readability wins over density.** Remove words or simplify the picture
   before shrinking text.

## Voice and copy

- Write short, direct sentences in sentence case. Prefer plain words. A heading
  is one plain sentence or noun phrase.
- No metaphors, slogans, rhetorical questions, "X, not Y" contrasts, clipped
  fragments, em dashes, semicolons, exclamation marks or serial commas in
  visitor-facing copy, metadata, demo text or copied prompts. Never alter CLI
  flags to match prose style.
- No eyebrows, tiny uppercase labels, badges or repeated subheadings.
- Call local-search a "local browser API for agents" in metadata and
  definitions. Avoid "tunnel", which implies a network proxy.
- Search is one capability. Mention reading pages and using signed-in sites
  before narrowing to search engines.
- Use the product name as `local-search`, the executable as `lsearch`, and the
  package names exactly as published.
- Say "no hosted search API key" or "no metered search bill" when precision is
  needed. Never imply that search engines, network access or a browser are
  unnecessary.
- Describe browser authority as an explicit choice: existing Chrome with Chrome
  approval, or a separate persistent profile with its own sign-in. Never imply
  silent access, cookie exporting, per-site consent or approval that lasts
  forever.
- State each limit once, next to the claim it limits. Keep approval, privacy and
  benchmark caveats when shortening text.
- Performance, cost, size, reliability and provider comparisons must match
  committed evidence and link to it or state the method.
- Never describe simulated UI as a live search.

## Color

Tokens live at the top of `app/globals.css`, with the dark values beside them.

| Token | Light | Role |
| --- | --- | --- |
| `--ground` | aqua gradient | the page behind every plate |
| `--casing` | `#0c2224` | code blocks |
| `--screen` | `#041415` | readout and benchmark plate |
| `--glass` | `#d6faf5` | glass, demo plate, context plate, install panel |
| `--glow` | `#6fe6f0` | lamps, vents and local-search's bars |
| `--key` | `#ff7d42` | the orange key |
| `--blue` | `#86b8ff` | the user's own Chrome |
| `--lime` | `#cfea62` | the separate profile |
| `--amber` | `#ffc651` | the closing install plate |
| `--paper` | `#f3fffd` | question rows and the docs sheet |

- **Orange marks two things:** copying an install command, and search results
  with their count (the numbered keys and the 264.5-token square). Nothing else is
  orange, so the eye goes to the Copy key.
- Blue always means the user's own Chrome and lime always means the separate
  profile, on the home page and in the docs.
- Separate areas with tone and space. No borders, divider lines, rails,
  reticles, hatching, dot fields or decorative grids.
- Shadows belong only under things that float: the pill and the box itself. A glow
  marks only the agent and the engine in use on the box.
- The only gradients are the ground, the light on glass and the shading of solid
  letters.
- Text has at least 4.5:1 contrast on its own plate in both themes.
- Keep third-party logos in their correct colors. Adapt only monochrome marks to
  their background, or set them on a white disc.

### Themes

- On first visit follow the device preference. Persist explicit choices locally,
  apply them before first paint and synchronize other tabs. Storage failures
  must not break the page or the toggle. Do not animate the whole page's color.
- The toggle comes immediately before GitHub, npm and crates.io. It shows the current
  theme as a sun or moon, its accessible label names the action, and its target
  is 48px. Initial load and reduced motion settle immediately.
- The demo plate keeps its light glass in both themes. Social images do not
  depend on the theme.
- The box has a separate light and dark render, so its edges reflect the ground
  it sits on.

## Typography

- Manrope is the only typeface, including commands and charts. Load
  one Latin variable font through `next/font`.
- Headings are large, 720 to 750 weight, tightly tracked and balanced. Body copy
  is 18px or larger. Nothing is below 16px, including demos, charts and
  footnotes. Never shrink text to make a layout fit.
- **Solid letters** are for the words agent and browser in the hero and in
  "Choose your browser". Each word is live text with a picture of the same letters
  lying exactly over it, in the metal of the footer's name: silver on the dark page
  and a deeper teal steel on the light one, where silver would fade.
  `scripts/hero-box/letters.js` draws the pictures. The live word keeps weight 750,
  which the pictures are drawn in. Every other heading and number is plain. High
  contrast mode and print show plain text.
- Commands turn ligatures off, because Manrope joins `--` into
  one dash.
- Use tabular numerals for measurements, prices and ranks.

## Shape and spacing

- On a laptop each section fits on one screen. Measure a change at 1440x900 and
  1440x790. Pictures take their height from the window with `svh`, and section
  headings use `--display`.
- Plates run to `--gap` (12px, 8px on phones) from the window edge and from each
  other, and have `--plate` corners (32 to 48px). Areas inside a plate use
  `--panel` corners. Controls are pills or large rounded keys.
- One level of area inside a plate is enough. Do not stack cards in cards.
- Every target is at least 42px, and 44px or more outside the box's glass.
- Reserve space for anything that changes. Switching a tab, metric, installer or
  copy state never moves other content.

## The box

- `scripts/hero-box/device.js` models the box and `scene.js` lights it and
  places the camera. Change those and run `scripts/hero-box/render.mjs`. Never
  redraw the box in SVG or CSS.
- The camera's lens is shifted, so the front face stays an exact rectangle while
  the top recedes. That lets live HTML sit exactly on the glass.
- `render.mjs` writes the pictures and `lib/box-views.json`, the position of the
  glass, readout, lamps and sockets as percentages. The page never hard-codes
  those positions.
- The four springs are a picture of their own, `box-spring`. `components/plug.tsx`
  cuts it into slices and leans each one more than the last, so a pressed agent
  swings on its spring and settles in about two seconds. It is only play, so it
  is not a button. Reduced motion turns it off.
- No shadow falls on the glass of the front views, because it would draw a line
  across the live controls.
- There are four pictures of the box: wide, tall for the hero at 680px and below, demo with
  lamps large enough to press, and turned for the closing plate. Wide and tall
  come in light and dark.
- `components/box.tsx` draws the box with live parts. The hero and the demo both
  use it. The glass holds what is being done and the readout holds the outcome.
  The four lamps are Google, Bing, Brave and DuckDuckGo. The four sockets hold
  Claude Code, Codex, Cursor and OpenClaw.
- Anything that comes out of a socket ends in something. A front view has agent
  tiles on the sockets. The turned view has four cables, each plugged into an
  agent block. The turned box faces left, toward the install panel.
- Copying starts at the pressed key: a wave of light crosses the glass, the
  lamps light in turn, the readout says Copied and moves on to Paste. Apart from a
  pressed agent, the box is still at all other times.

## Page sections

The order is hero, workflow, browser choice, benchmarks, questions, closing
install, footer. Preserve the anchors `#top`, `#demo`, `#output`, `#workflow`,
`#browser-choice`, `#benchmarks`, `#compare` and `#faq`.

### Header and footer

- The header sits on the ground without a bar. It has the logo, Demo, Benchmarks,
  FAQ and Docs, then the theme toggle, GitHub, npm and crates.io. Phones keep the
  logo, Docs, the toggle, GitHub and npm.
- The footer is a dark plate with four large link plates (Docs, GitHub, npm and
  crates.io), the logo and name in silver across the page, a link to Kevin Liu and the Rust
  trademark sentence.

### Hero

- `--beat` is the one spacing unit, taken from the window's height. It sets the
  space from the header to the headline, to the box and to the fold. The box takes
  the height that is left, so the whole hero fits on one screen from 1000x617 up.
- Agent tiles are equal in size, centered on their sockets and rest on top of the
  springs. Every spring shows in full. They show names
  when the box is at least 820px wide. The box's three top buttons stay in front
  of the sockets and never under a tile.

### Install controls

- Cargo is the default. The choice between Cargo, npm and Agent is shared by every install control
  on the page.
- Agent copies the setup prompt for a coding agent. The other two copy the exact
  command. The control shows Copied in place, announces it to
  screen readers and reports a failed copy.
- The floating pill appears after the hero's control has scrolled away and
  leaves when the closing one arrives. It is inert while hidden and does not
  cover the footer. On phones it spans the width with a thumb-sized Copy key.

### Workflow

- On a wide screen the example tabs sit beside the heading.
- The demo shows one request from start to end in four numbered steps: You ask,
  Your agent runs lsearch, Chrome does it, You get the answer. The box in step 2
  shows the command, the lit engine and the count.
- All four agents stand on the box and the one in use glows. All four engine lamps
  are buttons. Pressing one plays the search with that engine, and it glows while
  the search example is shown.
- There are three examples: a web search, a public page and a page behind a
  login. They play once when the demo is first seen. A tab replays its own.
- It is a replay with its own timing. The page has no note about this (Kevin,
  December 31, 2026), so never call it live and never use its timing as a claim.
  The README keeps its note under the demo.
- The search is a recorded DuckDuckGo trace in `lib/traces.ts`. The other engines
  replay the same results. The page example quotes docs.rs as it was on December
  30, 2026. The invoices are invented and use example.com.
- The initial HTML, keyboard selection and reduced motion show the finished
  example. Heights are reserved, so changing the example never moves the page.
- Tabs support arrow keys, Home, End, Enter and Space.

### Browser choice

- Two plates compare existing Chrome (`lsearch connect --existing`) in blue with
  a separate persistent profile (`lsearch connect --managed`) in lime. Both
  commands are visible and copyable, with setup in a native disclosure: Chrome
  144 or later, remote debugging and explicit approval.
- The blue picture shows logos of example sites, the agent's pointer and
  Chrome's approval prompt. It must not imply a verified integration with any of
  the sites. The lime picture shows the agent in its own window with yours locked
  behind it.
- State the guarantee once: lsearch saves the choice, reports a disconnected
  browser and never switches to another one. On macOS and Linux one approved
  connection is reused, `lsearch disconnect` ends it without closing Chrome and
  reconnecting asks for approval again.
- Never imply that visiting this website reads cookies, connects a browser or
  runs a command.

### Benchmarks

- Use only committed results from `benchmarks/` and wording supported by
  `benchmarks/README.md`.
- Three large keys select Cost, Speed or Reading, in that order. Each key shows
  local-search's own number. The chart below shows all five providers on one
  shared scale starting at zero, and local-search uses `--glow`. A zero cost has
  no bar. The line under the chart says what is measured and gives both dates.
- local-search and the paid APIs were measured on different days. Keep both dates
  under the chart, in the table and in the disclosure until all five are measured
  together.
- `lib/benchmarks.ts` holds the local numbers and `lib/benchmarks.test.mjs`
  checks them against the recorded run. The speed is for searches with an empty
  cache. The disclosure gives the cached time and the other two runs.
- The 96.0% comparison has its own glass plate. It draws 264.5 and 6,500 visible
  tokens as two squares whose areas are to scale. It compares command and output
  with a snapshot of the same page and does not count screenshot image tokens.
- The "How we measured" disclosure keeps the workload, cache state, machine load,
  snippet lengths, the limits on result quality, the full table and links to the
  method and data.
- Label prices with their recorded date. New price claims need a dated source.

### Questions

- Questions are native disclosures in server-rendered HTML. The first is open
  and one is open at a time.
- On desktop a glass display beside the list shows one large picture for the open
  question. Pictures are keyed by question, so reordering cannot mix them up.
  They are decorative and the answer never depends on them.

### Closing install

- The amber plate repeats the install control beside the turned box, with links
  to the docs and the agent skill. The box faces the control.

## Documentation at /docs

- The guide is one calm sheet of `--paper` on the ground with the same header,
  type and icons. A dark section index stays in view on desktop. Phones get a
  native "On this page" disclosure.
- Setup and tasks come before the full agent reference. Each section has a task
  name, one purpose sentence, a diagram where useful and the main command. Extra
  flags, setup and errors go in one named disclosure per section.
- Body copy is at least 18px. Commands are selectable, copyable and wrap on a
  320px screen.
- `docs-diagrams.tsx` uses live HTML text, solid tones and existing icons. Do
  not replace the diagrams with screenshots or claim that they are live browser
  sessions.
- The canonical walkthrough and seven screenshots live in `../docs/`. Keep the
  screenshots in one disclosure at the end with dates, synthetic-data labels and
  permission boundaries. Never use screenshots of private accounts.
- The build copies approved screenshots and Markdown into `public/docs-assets/`.
  Keep those copies out of Git.

## Motion

- Motion answers an input or plays the demo. Nothing moves on page load and
  sections have no entrance animations.
- Start from the control that was pressed. Color changes in 130ms, presses scale
  to 94%, and movement uses `--spring` or `--ease` for 220 to 500ms.
- Animate transform and opacity. Disclosures are the exception and all share one
  height transition.
- `prefers-reduced-motion: reduce` removes every duration and shows the
  finished demo. All content stays visible and usable.

## Accessibility

- Preserve the skip link, landmarks, heading order, table semantics and section
  labels. Use native links, buttons and details.
- Focus is a 3px outline in the current text color. `prefers-contrast: more`
  outlines every control.
- Pair color with text, position or shape for every state and comparison.
- Decorative pictures are hidden from assistive technology.
- Respect browser zoom.

## Icons and logos

- `components/icons.tsx` is one set of solid 24px icons with rounded corners. Add
  to it before considering a dependency. Do not mix in outline icons.
- The logo is a search glass. Its lens is the box's screen and its handle is the
  slash of `/ls`. `lib/logo.json` holds its shape, which `components/brand-logo.tsx`,
  the box's displays and the icons all read. `--logo-screen` fills the lens.
- `MetalLogo` is the same logo in solid metal, for the header and the install pill.
  `scripts/hero-box/letters.js` draws it, the footer's name and the social card's
  headline. Use the flat logo inside pictures and below 28px.
- `scripts/icons.mjs` writes a flat favicon for tabs and metal icons for home
  screens.
- Third-party marks live in `public/brand/` with their correct proportions and
  colors. Do not hotlink or redraw them.

## Social images and README animation

- `lib/social-image.tsx` draws the 1200x630 Open Graph and Twitter images: the
  headline with agent and browser in steel, the install command and the turned
  box. It uses `headline.png`, `logo-steel.png` and `box.png` from `public/hero/`, because its
  renderer cannot read WebP. Keep its words and alt text equal to the page.
- The README uses pictures of this site: the hero in both themes, the demo, the two
  browser plates, the speed chart and the reading comparison.
  `scripts/readme-images.mjs` photographs the build and writes
  `public/social/2026-12/`. Run it when one of those sections changes. Keep the
  replay note beside the demo and both dates in the chart.
- `public/social/2026-09/` holds the September launch kit. `../docs/launch/README.md`
  owns its asset map and proof record.
- `public/social/local-search-demo.gif` and the earlier slides stay as
  historical assets.

## SEO and machine-readable content

- `app/layout.tsx`, `lib/seo.ts`, JSON-LD, `manifest.ts`, `robots.ts` and
  `sitemap.ts` own canonical metadata and product facts.
- Headings, explanations, answers, links and demo content are in the initial
  HTML.
- Keep `/llms.txt`, `/llms-full.txt` and `/benchmarks.json` aligned with the
  page. Keep the Twitterbot rules for `/api/og`, `/api/og-home`,
  `/opengraph-image` and `/twitter-image`.
- Metadata uses the `localsearch.kevinliu.studio` identity and the same names,
  claims, measurements and links as the page.

## Performance

- Use stable Next.js and React releases.
- Pages are Server Components. Hydrate only the install controls, workflow,
  benchmark keys, questions, copy buttons and theme toggle.
- Ship one font, no icon library, no animation library and no runtime 3D. The
  box is a WebP picture and only the one for the current layout and theme loads.
- The headline is the LCP candidate and never waits for an animation.
- Build output, client JavaScript, asset weight, layout shift and horizontal
  overflow are release checks.

## Ownership map

- `app/page.tsx`: section order and the closing plate.
- `app/globals.css`: tokens, base type, header, buttons, install
  controls, hero and plates. Section styles sit beside their component.
- `components/box.tsx`: the box with its live parts. `hero-box.tsx` is the hero's.
- `components/install-control.tsx`, `install-panel.tsx`, `install-pill.tsx`: the
  shared control and where it appears. `lib/install-commands.ts` owns the
  commands, `lib/install.ts` the shared choice and `lib/use-copy.ts` copying.
- `components/browser-workflow.tsx`: the three examples and their timeline.
- `components/browser-connection.tsx`: the two browser plates.
- `components/benchmark-comparison.tsx`: charts, context plate and methodology.
- `lib/benchmarks.ts`: the local numbers and both dates.
- `components/site-footer.tsx`: the footer.
- `components/questions.tsx`: questions and their pictures.
- `components/theme-toggle.tsx` and `lib/theme.ts`: theme choice and storage.
- `app/docs/`: the guide, its styles and its diagrams.
- `components/solid.tsx` and `solid.css`: the metal words.
- `scripts/hero-box/`: the box, the metal lettering and their renderer.
  `scripts/icons.mjs`: the icons. `scripts/readme-images.mjs`: the README's pictures.

Replace what a change makes obsolete. Do not layer overrides on old styles.

## Verification

1. Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` and
   `pnpm test:docs` from `site/`.
2. Look at every section in both themes at 1440x900 and 390x844. Check 320, 360,
   430, 768, 1024 and 1920px for overflow and collisions.
3. Use all three installers in all three install controls and read the clipboard.
   Check the pill while scrolling down and back up.
4. Use every agent tab, metric, question and disclosure with pointer and
   keyboard, and repeat with reduced motion.
5. Open `/opengraph-image` and `/twitter-image`.
6. Check every number, size, price and engine claim against committed sources.
7. Run `git diff --check` and confirm that no browser profile, capture or secret
   is included.
