---
name: local-search-site-scripts
description: Deterministic public documentation asset sync and static-export checks.
---

# Site scripts

## Purpose
Keep the deployed documentation tied to canonical repo sources, without a new
runtime dependency or a second copy of screenshots in Git.

## Files
- sync-docs.mjs runs before dev/build. It copies an explicit list of seven
  authored screenshots and rewrites relative Markdown links for the web.
- hero-box/ models and renders the box. render.mjs writes public/hero/ and
  lib/box-views.json; its header says how to run it.
  letters.js draws the glossy logo, the footer's name, the words agent and browser and the
  social headline.
  Pass "letters" or a view's name to redraw only that.
- icons.mjs writes the flat favicon from lib/logo.json and the glossy app icons
  from public/hero/logo-teal.png.
- readme-images.mjs photographs the finished build for the README and writes
  public/social/2026-12/. It serves the build from disk and blocks every other
  request.
- check-docs.mjs checks the finished static export. Run pnpm test:docs after build.

## Boundaries
Never glob-copy artifacts, profiles, account captures, or private output into
public/. Generated public/docs-assets/ is ignored. Add a public-safe image only
after checking its provenance and inspecting it. Keep /docs-assets separate from
/docs so the static directory cannot shadow the page route.

## Verification
Run pnpm build and pnpm test:docs. Check Markdown/image URLs in the browser and
preserve homepage metadata separately from the docs TechArticle.
