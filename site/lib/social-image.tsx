/* eslint-disable @next/next/no-img-element */

import { ImageResponse } from "next/og";
import { readFileSync } from "node:fs";
import path from "node:path";
import { INSTALL_COMMANDS } from "@/lib/install-commands";
import { SOCIAL_IMAGE_ALT } from "@/lib/seo";

export const socialImageSize = { width: 1200, height: 630 };
export const socialImageContentType = "image/png";
export const socialImageAlt = SOCIAL_IMAGE_ALT;

const ink = "#04201f";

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

// Pictures from scripts/hero-box: the page's headline with its glossy words and the turned box with its four agents.
const headline = { width: 616, height: (616 * 614) / 1240 };
const box = { width: 634, height: (634 * 1760) / 1800 };

export function createSocialImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", color: ink, fontFamily: "Manrope", fontWeight: 700, backgroundImage: "linear-gradient(180deg, #a5f3ec, #45cdca)" }}>
        <img alt="" src={asset("hero/box.png")} width={box.width} height={box.height} style={{ position: "absolute", top: 4, right: -12 }} />
        <div style={{ position: "absolute", top: 40, left: 52, display: "flex", alignItems: "center", fontSize: 34, letterSpacing: -1.5 }}>
          <img alt="" src={asset("hero/logo-teal.png")} width={78} height={68} style={{ marginRight: 12 }} />local-search
        </div>
        <img alt="" src={asset("hero/headline.png")} width={headline.width} height={headline.height} style={{ position: "absolute", top: 134, left: 41 }} />
        <div style={{ position: "absolute", bottom: 50, left: 52, display: "flex", alignItems: "center", height: 84, padding: "0 34px", borderRadius: 42, color: "#d6faf5", backgroundColor: ink, fontSize: 34, letterSpacing: -1.4 }}>{INSTALL_COMMANDS.cargo}</div>
      </div>
    ),
    { ...socialImageSize, fonts },
  );
}
