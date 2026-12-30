// Writes the site's icons from lib/logo.json: node scripts/icons.mjs
// Needs sharp, which Next.js installs.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const sharp = createRequire(require.resolve("next/package.json"))("sharp");
const site = (file) => fileURLToPath(new URL(`../${file}`, import.meta.url));
const logo = JSON.parse(readFileSync(site("lib/logo.json"), "utf8"));

// `radius` rounds the tile and `width` is the mark's share of it. Phones round their own icons, so those are square.
function icon(radius, width) {
  const scale = (64 * width) / logo.width;
  const x = (64 - logo.width * scale) / 2;
  const y = (64 - logo.height * scale) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="${radius}" fill="#45cdca"/>
  <g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${scale.toFixed(4)})" fill="#04201f">
    <path fill="#fff" d="${logo.screen}"/>
    <path d="${logo.handle}"/>
    <path fill-rule="evenodd" d="${logo.body}"/>
  </g>
</svg>
`;
}
const png = (svg, size) => sharp(Buffer.from(svg), { density: 72 * (size / 64) * 2 }).resize(size, size).png({ compressionLevel: 9 }).toBuffer();

const tab = icon(16, 0.76);
writeFileSync(site("app/icon.svg"), tab);
writeFileSync(site("app/apple-icon.png"), await png(icon(0, 0.66), 180));
for (const size of [192, 512]) writeFileSync(site(`public/icon-${size}.png`), await png(icon(0, 0.62), size));

// An .ico is a small directory followed by the PNG files.
const sizes = [16, 32, 48];
const images = await Promise.all(sizes.map((size) => png(tab, size)));
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(sizes.length, 4);
let offset = head.length;
images.forEach((image, index) => {
  const at = 6 + 16 * index;
  head.writeUInt8(sizes[index], at);
  head.writeUInt8(sizes[index], at + 1);
  head.writeUInt16LE(1, at + 4);
  head.writeUInt16LE(32, at + 6);
  head.writeUInt32LE(image.length, at + 8);
  head.writeUInt32LE(offset, at + 12);
  offset += image.length;
});
writeFileSync(site("app/favicon.ico"), Buffer.concat([head, ...images]));
