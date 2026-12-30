// Renders scene.js to public/hero/: the wide and tall front views for the light and dark page, the demo's front view,
// the turned view for the closing panel, and box.png for the social card, whose renderer cannot read WebP. letters.js adds the glossy logo, the
// footer's name, the words agent and browser, and the social card's headline. It also writes lib/box-views.json,
// which tells the page where the glass, lamps and sockets sit. three and playwright-core are not site dependencies, so
// name a folder whose node_modules has each, and have Chrome and cwebp installed:
//   THREE_FROM=<folder> PLAYWRIGHT_FROM=<folder> node scripts/hero-box/render.mjs
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";

const here = import.meta.dirname;
const three = path.join(process.env.THREE_FROM, "node_modules/three");
const { chromium } = createRequire(path.join(process.env.PLAYWRIGHT_FROM, "package.json"))("playwright-core");
const page = `<!doctype html><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script><script type="module" src="/scene.js"></script><script type="module" src="/letters.js"></script>`;
const only = process.argv[2]; // a view's name redraws just that view, and "letters" just the lettering
const pictures = [
  ["wide", "light"],
  ["wide", "dark"],
  ["tall", "light"],
  ["tall", "dark"],
  ["demo", "light"],
  ["turned", "light"],
];

const HEADLINE = ["Let your agent", "use your", "browser."]; // the page's h1
const SOLID = ["agent", "browser"]; // the words that components/solid.tsx covers with these pictures
const letters = {
  "logo-teal": ["logo", { look: "teal", width: 640, height: 560 }],
  "logo-ice": ["logo", { look: "ice", width: 640, height: 560 }],
  "name-ice": ["words", { look: "ice", mark: true, lines: ["local-search"], width: 2400, tight: 0.022, pad: 0.012, above: 0.78, below: 0.1 }],
  headline: ["words", { look: "teal", lines: HEADLINE, solid: SOLID, width: 1240, tight: 0.05 }],
  ...Object.fromEntries(SOLID.flatMap((word) => ["teal", "ice"].map((look) => [`${word}-${look}`, ["words", { look, lines: [word], em: 240 }]]))),
};
const PNG = ["logo-teal", "headline"]; // read by the social card and scripts/icons.mjs

const out = path.join(here, "../../public/hero");
mkdirSync(out, { recursive: true });
const work = mkdtempSync(path.join(tmpdir(), "box-"));
const browser = await chromium.launch({ channel: "chrome", args: ["--force-color-profile=srgb"] });
try {
  const tab = await browser.newPage();
  tab.on("pageerror", (error) => console.error(error.message));
  await tab.route("http://box.localhost/**", (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/") return route.fulfill({ contentType: "text/html", body: page });
    const [file, contentType] = pathname.startsWith("/three/") ? [path.join(three, pathname.slice(7)), "text/javascript"]
      : pathname.startsWith("/brand/") ? [path.join(here, "../../public", pathname), "image/svg+xml"]
      : pathname === "/logo.json" ? [path.join(here, "../../lib/logo.json"), "application/json"]
      : pathname === "/font.ttf" ? [path.join(here, "../../assets/fonts/Manrope-750.ttf"), "font/ttf"]
      : [path.join(here, pathname), "text/javascript"];
    return route.fulfill({ contentType, body: readFileSync(file) });
  });
  await tab.goto("http://box.localhost/");
  await tab.waitForFunction(() => window.picture && window.words, null, { timeout: 60_000 });
  const save = (name, png, quality = "86") => {
    const raw = path.join(work, `${name}.png`);
    writeFileSync(raw, Buffer.from(png.split(",")[1], "base64"));
    execFileSync("cwebp", ["-quiet", "-q", quality, "-alpha_q", "100", "-m", "6", raw, "-o", path.join(out, `${name}.webp`)]);
    return raw;
  };
  const views = await tab.evaluate(() => ({ wide: window.places("wide"), demo: window.places("demo"), tall: window.places("tall") }));
  writeFileSync(path.join(here, "../../lib/box-views.json"), `${JSON.stringify(views, null, 2)}\n`);
  for (const [view, theme] of pictures.filter(([name]) => !only || name === only)) {
    const name = view === "turned" || view === "demo" ? `box-${view}` : `box-${view}-${theme}`;
    const png = await tab.evaluate(([v, t]) => window.picture(v, t), [view, theme]);
    const raw = save(name, png);
    if (name === "box-turned") execFileSync("sips", ["-Z", "1300", raw, "--out", path.join(out, "box.png")], { stdio: "ignore" });
  }
  if (!only || only === "letters")
    for (const [name, [draw, options]] of Object.entries(letters)) {
      const png = await tab.evaluate(([d, o]) => window[d](o), [draw, options]);
      if (PNG.includes(name)) writeFileSync(path.join(out, `${name}.png`), Buffer.from(png.split(",")[1], "base64"));
      if (name !== "headline") save(name, png);
    }
} finally {
  await browser.close();
  rmSync(work, { recursive: true });
}
