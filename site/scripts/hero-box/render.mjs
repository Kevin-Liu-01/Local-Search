// Renders scene.js to public/hero/box.webp for the page and box.png for the
// social card, whose renderer cannot read WebP. three and playwright-core are not site
// dependencies, so name a folder whose node_modules has each, and have Chrome, cwebp and dwebp installed:
//   THREE_FROM=<folder> PLAYWRIGHT_FROM=<folder> node scripts/hero-box/render.mjs
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const here = import.meta.dirname;
const three = path.join(process.env.THREE_FROM, "node_modules/three");
const { chromium } = createRequire(path.join(process.env.PLAYWRIGHT_FROM, "package.json"))("playwright-core");
const page = `<!doctype html><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script><script type="module" src="/scene.js"></script>`;

const browser = await chromium.launch({ channel: "chrome", args: ["--force-color-profile=srgb"] });
try {
  const tab = await browser.newPage();
  tab.on("pageerror", (error) => console.error(error.message));
  await tab.route("http://box.localhost/**", (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/") return route.fulfill({ contentType: "text/html", body: page });
    const file = pathname.startsWith("/three/") ? path.join(three, pathname.slice(7)) : path.join(here, pathname);
    return route.fulfill({ contentType: "text/javascript", body: readFileSync(file) });
  });
  await tab.goto(`http://box.localhost/`);
  await tab.waitForFunction(() => window.picture, null, { timeout: 60_000 });
  const png = Buffer.from((await tab.evaluate(() => window.picture)).split(",")[1], "base64");
  const out = path.join(here, "../../public/hero");
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/box.png`, png);
  execFileSync("cwebp", ["-quiet", "-q", "88", "-alpha_q", "100", "-resize", "960", "0", `${out}/box.png`, "-o", `${out}/box.webp`]);
  execFileSync("dwebp", ["-quiet", `${out}/box.webp`, "-resize", "480", "440", "-o", `${out}/box.png`]);
} finally {
  await browser.close();
}
