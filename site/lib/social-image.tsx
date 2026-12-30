/* eslint-disable @next/next/no-img-element */

import { ImageResponse } from "next/og";
import { readFileSync } from "node:fs";
import path from "node:path";
import { LocalSearchLogo } from "@/components/brand-logo";
import views from "@/lib/box-views.json";
import { INSTALL_COMMANDS } from "@/lib/install-commands";
import { SITE_URL, SOCIAL_IMAGE_ALT } from "@/lib/seo";

export const socialImageSize = { width: 1200, height: 630 };
export const socialImageContentType = "image/png";
export const socialImageAlt = SOCIAL_IMAGE_ALT;

const ink = "#04201f";
const key = "#ff7d42";

// Static instances of the site's Manrope (docs/launch/fonts), since Satori
// cannot read a variable font's weight axis. The 400 instance has no kerning
// table: Satori widens the space after commas when it applies Manrope's.
const fonts = ([[400, 400], [620, 600], [750, 700]] as const).map(([file, weight]) => ({
  name: "Manrope",
  data: readFileSync(path.join(process.cwd(), "assets", "fonts", `Manrope-${file}.ttf`)),
  weight,
  style: "normal" as const,
}));

function asset(file: string) {
  const type = file.endsWith(".png") ? "image/png" : "image/svg+xml";
  return `data:${type};base64,${readFileSync(path.join(process.cwd(), "public", file)).toString("base64")}`;
}

// The hero's front view at a fixed size. box-views.json holds each part in percent of the picture.
const box = { width: 676, height: 676 / views.wide.ratio, left: 262, top: 216 };
const at = (spot: { left: number; top: number }) => ({ left: (spot.left / 100) * box.width, top: (spot.top / 100) * box.height });
const area = (spot: { left: number; top: number; width: number; height: number }) => ({
  ...at(spot),
  position: "absolute" as const,
  display: "flex",
  width: (spot.width / 100) * box.width,
  height: (spot.height / 100) * box.height,
});
const agents = ["claude", "codex", "cursor-mono", "openclaw"];
const engines = ["google", "bing", "brave", "duckduckgo"];

export function createSocialImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", color: ink, fontFamily: "Manrope", backgroundImage: "linear-gradient(180deg, #86ebe3, #45cdca)" }}>
        <div style={{ position: "absolute", top: 34, left: 48, right: 48, display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 24, fontWeight: 700, letterSpacing: -0.7 }}>
          <div style={{ display: "flex", alignItems: "center" }}><LocalSearchLogo style={{ width: 46, height: 32, marginRight: 12 }} />local-search</div>
          <div style={{ display: "flex" }}>{new URL(SITE_URL).host}</div>
        </div>
        <div style={{ position: "absolute", top: 80, left: 0, width: 1200, display: "flex", justifyContent: "center", fontSize: 64, fontWeight: 700, letterSpacing: -3 }}>Let your agent use your browser.</div>
        <div style={{ position: "absolute", display: "flex", ...box }}>
          <img alt="" src={asset("hero/box.png")} width={box.width} height={box.height} style={{ position: "absolute", inset: 0 }} />
          {agents.map((name, index) => {
            const { left, top } = at(views.wide.plugs[index]);
            return <div key={name} style={{ position: "absolute", left: left - 27, top: top - 32, width: 54, height: 54, borderRadius: 27, display: "flex", alignItems: "center", justifyContent: "center", backgroundColor: "#fff" }}><img alt="" src={asset(`brand/${name}.svg`)} width={34} height={34} /></div>;
          })}
          <div style={{ ...area(views.wide.screen), alignItems: "center", justifyContent: "space-between", padding: "12px 12px 12px 18px" }}>
            <div style={{ display: "flex", fontSize: 24, fontWeight: 700, letterSpacing: -1 }}>{INSTALL_COMMANDS.cargo}</div>
            <div style={{ width: 82, height: "100%", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 14, backgroundColor: key, color: "#1f0b01", fontSize: 22, fontWeight: 700, letterSpacing: -0.5 }}>Copy</div>
          </div>
          <div style={{ ...area(views.wide.side), flexDirection: "column", justifyContent: "space-between", padding: 12, color: "#dffcf8", fontWeight: 700 }}>
            <div style={{ display: "flex", fontSize: 25, letterSpacing: -1 }}>Install</div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              {[1, 2, 3].map((step) => <div key={step} style={{ marginTop: 7, display: "flex", alignItems: "center" }}><div style={{ width: 38, height: 38, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 10, backgroundColor: key, color: "#1f0b01", fontSize: 24 }}>{step}</div><div style={{ marginLeft: 9, width: 38, height: 9, borderRadius: 5, backgroundColor: "#6fe6f0" }} /></div>)}
            </div>
          </div>
          {engines.map((name, index) => {
            const { left, top } = at(views.wide.lamps[index]);
            return <img key={name} alt="" src={asset(`brand/${name}.svg`)} width={20} height={20} style={{ position: "absolute", left: left - 10, top: top - 10 }} />;
          })}
        </div>
      </div>
    ),
    { ...socialImageSize, fonts },
  );
}
