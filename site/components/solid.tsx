import "./solid.css";

// Turns live text into solid letters. Each filter rounds the outline of the words, lights it from above and reads a
// color off the ramp: first the underside of a stroke, then its flat middle, then its top edge. A dark top edge
// keeps the highlight inside the letter. The last color is the
// side. solid.css picks the filter for a heading's size, and text without a filter is plain and readable.
const MATERIALS = {
  steel: ["#17696a", "#0a3f41", "#041b1c", "#062022", "#0c383a", "#8fdcd8", "#0f5557", "#063f41"],
  silver: ["#86c6c8", "#bfe4e4", "#eefaf9", "#dcedec", "#b9d5d5", "#ffffff", "#ffffff", "#2a7377"],
  aqua: ["#035259", "#05666d", "#0a7c83", "#0b8990", "#109ba2", "#5ccfd1", "#c9fffb", "#023c42"],
  blue: ["#0a2c80", "#0f389a", "#154bbb", "#1a55cd", "#2463dc", "#a9c8ff", "#2d6bdf", "#0a2c70"],
  green: ["#203900", "#2b4b00", "#386000", "#416c00", "#4c7b02", "#cfef7f", "#548409", "#213a00"],
  bronze: ["#3a1a00", "#542700", "#713900", "#7f4200", "#985307", "#d99435", "#ffe7ae", "#3a1a00"],
};
// How round and how deep the letters are, in pixels, for text near 24, 48, 80 and 160 pixels high.
const SIZES = { s: 0.7, m: 1.8, l: 3.2, xl: 6.4 };

const channel = (ramp: string[], at: number) => ramp.map((color) => (parseInt(color.slice(at, at + 2), 16) / 255).toFixed(3)).join(" ");
const markup = Object.entries(MATERIALS).flatMap(([name, colors]) => {
  const ramp = colors.slice(0, -1);
  const side = colors.at(-1);
  return Object.entries(SIZES).map(([size, k]) => {
    const down = [0.3, 0.6, 0.9, 1.2].map((step) => (step * k).toFixed(2));
    return `<filter id="${name}-${size}" x="-4%" y="-10%" width="108%" height="130%" color-interpolation-filters="sRGB">`
      + `<feGaussianBlur in="SourceAlpha" stdDeviation="${(k * 0.85).toFixed(2)}"/>`
      + `<feDiffuseLighting surfaceScale="${(k * 2.4).toFixed(2)}" lighting-color="#fff"><feDistantLight azimuth="262" elevation="30"/></feDiffuseLighting>`
      + `<feComponentTransfer>${[1, 3, 5].map((at, i) => `<feFunc${"RGB"[i]} type="table" tableValues="${channel(ramp, at)}"/>`).join("")}</feComponentTransfer>`
      + `<feComposite in2="SourceAlpha" operator="in" result="face"/>`
      + `<feMorphology in="SourceAlpha" operator="dilate" radius="${Math.max(0.2, k * 0.1).toFixed(2)}" result="rim"/>`
      + `<feFlood flood-color="${side}"/><feComposite in2="rim" operator="in" result="side"/>`
      + down.map((dy, i) => `<feOffset in="side" dy="${dy}" result="d${i}"/>`).join("")
      + `<feMerge>${["d3", "d2", "d1", "d0", "side", "face"].map((layer) => `<feMergeNode in="${layer}"/>`).join("")}</feMerge></filter>`;
  });
}).join("");

export const SolidLetters = () => <svg className="solid-letters" aria-hidden="true" width="0" height="0" dangerouslySetInnerHTML={{ __html: markup }} />;
