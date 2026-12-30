// Photographs the built site for the README, so its pictures always match the page. Run `pnpm build` first.
// playwright-core is not a site dependency, so name a folder whose node_modules has it, and have Chrome, cwebp and
// ffmpeg installed:
//   PLAYWRIGHT_FROM=<folder> node scripts/readme-images.mjs [stills|demo]
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";

const { chromium } = createRequire(path.join(process.env.PLAYWRIGHT_FROM, "package.json"))("playwright-core");
const site = path.join(import.meta.dirname, "..");
const out = path.join(site, "public/social/2026-12");
const only = process.argv[2];
const FPS = 15;
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };
mkdirSync(out, { recursive: true });
const work = mkdtempSync(path.join(tmpdir(), "readme-"));
const browser = await chromium.launch({ channel: "chrome", args: ["--force-color-profile=srgb"] });

// Serves the export from disk. Nothing leaves this machine, analytics included.
async function open(options, before) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on("pageerror", (error) => { throw error; });
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    const file = path.join(site, "out", url.pathname === "/" ? "index.html" : url.pathname);
    if (url.host !== "site.localhost" || !statSync(file, { throwIfNoEntry: false })?.isFile()) return route.abort();
    return route.fulfill({ contentType: TYPES[path.extname(file)] ?? "application/octet-stream", body: readFileSync(file) });
  });
  await before?.(page);
  await page.goto("http://site.localhost/");
  await page.evaluate(() => document.fonts.ready);
  return page;
}

async function stills(colorScheme) {
  const page = await open({ viewport: { width: 1280, height: 780 }, deviceScaleFactor: 1.5, colorScheme, reducedMotion: "reduce" });
  await page.addStyleTag({ content: `
    html, body { background: none !important; }
    .site-header, .install-pill, .skip-link, .choice__setup { display: none !important; }
    .hero { background: var(--ground); border-radius: 56px; padding-top: 48px; }
    .browser-choice { padding-block: 0; }` });
  const save = async (name, selector) => {
    const png = path.join(work, `${name}.png`);
    await page.locator(selector).screenshot({ path: png, omitBackground: true });
    execFileSync("cwebp", ["-quiet", "-q", "88", "-alpha_q", "100", "-m", "6", png, "-o", path.join(out, `${name}.webp`)]);
  };
  await save(`hero-${colorScheme}`, ".hero");
  if (colorScheme === "dark") return;
  await save("choice", ".browser-choice__plates");
  await page.getByRole("button", { name: "Speed" }).click();
  await save("speed", ".bench__board");
  await save("reading", ".context");
}

// Plays the first example one frame at a time, with the page's clock and every animation held between frames.
async function demo() {
  const page = await open({ viewport: { width: 1280, height: 1120 }, colorScheme: "light" }, (tab) => tab.clock.install({ time: 0 }));
  await page.clock.pauseAt(600_000);
  await page.addStyleTag({ content: `
    html { scroll-behavior: auto !important; }
    .install-pill, .skip-link, .demo-tabs, .demo-note { display: none !important; }
    .workflow-plate { margin: 0 !important; border-radius: 0 !important; }` });
  await page.locator(".workflow-plate").evaluate((plate) => plate.scrollIntoView());
  await page.waitForFunction(() => document.querySelector("#output").dataset.phase === "0");
  const box = await page.locator(".workflow-plate").boundingBox();
  const clip = { x: 0, y: box.y, width: 1280, height: Math.floor(box.height / 2) * 2 };
  const frames = Math.round(7.4 * FPS);
  for (let frame = 0; frame < frames; frame++) {
    await page.screenshot({ path: path.join(work, `frame-${String(frame).padStart(3, "0")}.png`), clip });
    await page.clock.runFor(1000 / FPS);
    await page.evaluate(async (step) => {
      // The held clock also holds timers and animation frames, so wait for React with a message instead.
      await new Promise((done) => {
        const { port1, port2 } = new MessageChannel();
        port1.onmessage = done;
        port2.postMessage(null);
      });
      for (const animation of document.getAnimations()) {
        const { endTime } = animation.effect.getComputedTiming();
        const next = (animation.playState === "paused" ? animation.currentTime : 0) + step;
        animation.pause();
        if (next >= endTime) animation.finish();
        else animation.currentTime = next;
      }
    }, 1000 / FPS);
  }
  const input = ["-v", "error", "-y", "-framerate", String(FPS), "-i", path.join(work, "frame-%03d.png")];
  execFileSync("ffmpeg", [...input, "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart", path.join(out, "demo.mp4")]);
  execFileSync("ffmpeg", [...input, "-filter_complex", "scale=1000:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle", "-loop", "0", path.join(out, "demo.gif")]);
}

try {
  const jobs = [];
  if (only !== "demo") jobs.push(stills("light"), stills("dark"));
  if (only !== "stills") jobs.push(demo());
  await Promise.all(jobs);
} finally {
  await browser.close();
  rmSync(work, { recursive: true });
}
