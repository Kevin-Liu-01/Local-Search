// Renders scene.js to public/hero/: the wide and tall front views for the light and dark page, the turned view for the
// closing panel, and box.png for the social card, whose renderer cannot read WebP. It also writes lib/box-views.json,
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
const page = `<!doctype html><script type="importmap">{"imports":{"three":"/three/build/three.module.js"}}</script><script type="module" src="/scene.js"></script>`;
const only = process.argv[2]; // a view's name redraws just that view
const pictures = [
  ["wide", "light"],
  ["wide", "dark"],
  ["tall", "light"],
  ["tall", "dark"],
  ["turned", "light"],
];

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
  await tab.waitForFunction(() => window.picture, null, { timeout: 60_000 });
  const views = await tab.evaluate(() => ({ wide: window.places("wide"), tall: window.places("tall") }));
  writeFileSync(path.join(here, "../../lib/box-views.json"), `${JSON.stringify(views, null, 2)}\n`);
  for (const [view, theme] of pictures.filter(([name]) => !only || name === only)) {
    const name = view === "turned" ? "box-turned" : `box-${view}-${theme}`;
    const png = await tab.evaluate(([v, t]) => window.picture(v, t), [view, theme]);
    const raw = path.join(work, `${name}.png`);
    writeFileSync(raw, Buffer.from(png.split(",")[1], "base64"));
    execFileSync("cwebp", ["-quiet", "-q", "86", "-alpha_q", "100", "-m", "6", raw, "-o", path.join(out, `${name}.webp`)]);
    if (name === "box-wide-light") execFileSync("sips", ["-Z", "1240", raw, "--out", path.join(out, "box.png")], { stdio: "ignore" });
  }
} finally {
  await browser.close();
  rmSync(work, { recursive: true });
}
