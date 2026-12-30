// The logo and words as glossy, rounded letters. lib/logo.json and the site's own font give the ink, the ink is blown
// up like a balloon, and each pixel takes its color from the lights that its part of the surface reflects.
const LOGO = await (await fetch("/logo.json")).json();
document.fonts.add(await new FontFace("Manrope", "url(/font.ttf)").load());

const mix = (a, b, t) => a + (b - a) * t;
const step = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const light = (hex) => [1, 3, 5].map((at) => (parseInt(hex.slice(at, at + 2), 16) / 255) ** 2.2);
// Colors from straight down (-1) to straight up (1)
const ramp = (stops) => {
  const list = stops.map(([at, color]) => [at, light(color)]);
  return (x) => {
    let i = 1;
    while (i < list.length - 1 && x > list[i][0]) i++;
    const [[a, from], [b, to]] = [list[i - 1], list[i]];
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return from.map((value, k) => mix(value, to[k], t));
  };
};
// body: the color of the letter. room: what it mirrors. rim: light along the lower edge. window: the lamp on the left. top: where the overhead
// lamp ends, which leaves the rim above it dark.
const LOOKS = {
  // For the light page
  teal: {
    body: ramp([[-1, "#2fe0dc"], [-0.7, "#0c9798"], [-0.25, "#045b5e"], [0.3, "#034045"], [1, "#05585d"]]),
    room: ramp([[-1, "#a5fff9"], [-0.8, "#2bbdbc"], [-0.4, "#033a3e"], [0.2, "#022f33"], [1, "#022f33"]]),
    mirror: 0.1, rim: "#a5fff9", window: 0, top: 0.79, side: ["#04484b", "#021416"], lens: ["#ffffff", "#d3fbf7"],
  },
  // For the dark page and the footer
  ice: {
    body: ramp([[-1, "#1fb9bb"], [-0.6, "#67dcda"], [-0.1, "#b4f3f0"], [0.5, "#d9fbf9"], [1, "#9fe9e7"]]),
    room: ramp([[-1, "#ffffff"], [-0.8, "#7fe9e5"], [-0.4, "#4bb9bb"], [0.2, "#8fdedd"], [1, "#ffffff"]]),
    mirror: 0.15, rim: "#ffffff", window: 0.55, top: 0.86, side: ["#3a9c9f", "#0d4a4d"], lens: ["#5ff0f5", "#1fb6c4"],
  },
};

function blur(field, w, h, r) {
  const half = new Float32Array(field.length);
  const run = (from, to, lines, n, across, along) => {
    for (let l = 0; l < lines; l++) {
      let sum = 0;
      for (let i = -r; i < n; i++) {
        if (i + r < n) sum += from[l * across + (i + r) * along];
        if (i - r > 0) sum -= from[l * across + (i - r - 1) * along];
        if (i >= 0) to[l * across + i * along] = sum / (2 * r + 1);
      }
    }
  };
  for (let pass = 0; pass < 2; pass++) {
    run(field, half, h, w, w, 1);
    run(half, field, w, h, 1, w);
  }
}
// Solves for a skin held down at the outline and pushed out evenly. Across a stroke its height is a round tube's
// squared, and where strokes meet they flow into each other. Odd and even pixels take turns.
function inflate(ink, w, h) {
  const skin = new Float32Array(w * h);
  const turns = [0, 1].map((odd) => Int32Array.from({ length: w * h }, (_, i) => i).filter((i) => ink[i] > 0.5 && ((i % w) + Math.floor(i / w)) % 2 === odd));
  for (let k = 0; k < 420; k++)
    for (const pixels of turns)
      for (const i of pixels) skin[i] += 1.92 * ((skin[i - 1] + skin[i + 1] + skin[i - w] + skin[i + w] + 2) / 4 - skin[i]);
  return skin;
}
const sheet = (width, height) => {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  return [canvas, canvas.getContext("2d", { willReadFrequently: true })];
};

// Paints the ink of one canvas onto another as glossy letters. `em` is the size of its type in pixels.
function polish(canvas, target, look, em, { fat, corner }) {
  const { body, room, mirror, rim, window: lamp, top, side } = LOOKS[look];
  const { width: w, height: h } = canvas;
  const c = canvas.getContext("2d");
  const pixels = c.getImageData(0, 0, w, h);
  const ink = Float32Array.from({ length: w * h }, (_, i) => pixels.data[i * 4 + 3] / 255);
  // The strokes grow a little and lose their sharp corners, so no highlight ends in a spike.
  if (fat) {
    blur(ink, w, h, Math.round(corner * em));
    for (let i = 0; i < ink.length; i++) pixels.data[i * 4 + 3] = 255 * (ink[i] = Math.min(1, Math.max(0, (ink[i] - 0.5) * corner * em * 2.2 + 0.5)));
    c.putImageData(pixels, 0, 0);
  }
  const skin = inflate(ink, w, h);
  blur(skin, w, h, Math.max(1, Math.round(em * 0.004)));
  const edge = light(rim);
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (!ink[i]) continue;
      let nx = (skin[i - 1] - skin[i + 1]) * 0.3;
      let ny = (skin[i + w] - skin[i - w]) * 0.3;
      let nz = Math.sqrt(Math.max(skin[i], 0)) + em * 0.002;
      const long = Math.hypot(nx, ny, nz);
      nx /= long;
      ny /= long;
      nz /= long;
      // Seen from slightly above
      const facing = 2 * (ny * 0.1 + nz);
      const [rx, ry, rz] = [facing * nx, facing * ny - 0.1, facing * nz - 1];
      const above = step(0.26, 0.33, ry) * (1 - step(top, top + 0.09, ry)) * step(-0.8, -0.65, rx) * (1 - step(0.62, 0.8, rx)) * mix(0.72, 1, step(0.3, 0.8, ry));
      const left = lamp * step(-0.95, -0.9, rx) * (1 - step(-0.74, -0.66, rx)) * step(-0.45, -0.3, ry) * (1 - step(0.25, 0.4, ry));
      const sun = 1.2 * Math.max(0, rx * -0.36 + ry * 0.6 + rz * 0.714) ** 220;
      const white = Math.min(1, (above + left) * 1.3 + sun);
      const [own, seen] = [body(ny), room(ry)];
      const share = mirror + 0.6 * (0.05 + 0.95 * (1 - nz) ** 4);
      const under = 0.4 * (1 - nz) ** 3 * step(0.1, -0.9, ny);
      for (let k = 0; k < 3; k++) pixels.data[i * 4 + k] = 255 * Math.min(1, mix(own[k], seen[k], share) * (1 - white) + white + edge[k] * under) ** (1 / 2.2);
    }
  const [layer, l] = sheet(w, h);
  const deep = Math.round(em * 0.042);
  for (let down = deep; down > 0; down--) {
    l.globalCompositeOperation = "copy";
    l.drawImage(canvas, 0, down);
    l.globalCompositeOperation = "source-in";
    l.fillStyle = `color-mix(in oklab, ${side[1]} ${(100 * down) / deep}%, ${side[0]})`;
    l.fillRect(0, 0, w, h);
    target.drawImage(layer, 0, 0);
  }
  c.putImageData(pixels, 0, 0);
  target.drawImage(canvas, 0, 0);
}

const DENSITY = 2; // drawn at twice the size and halved, so thin highlights stay smooth
const FAT = { fat: 0.022, corner: 0.014 };
const finish = (canvas) => {
  const [small, c] = sheet(canvas.width / DENSITY, canvas.height / DENSITY);
  c.imageSmoothingQuality = "high";
  c.drawImage(canvas, 0, 0, small.width, small.height);
  return small.toDataURL("image/png");
};
// The logo at `scale` pixels to its own unit
function drawLogo(target, look, x, y, scale) {
  const [ink, c] = sheet(target.canvas.width, target.canvas.height);
  for (const context of [c, target]) context.setTransform(scale, 0, 0, scale, x, y);
  c.fill(new Path2D(LOGO.handle));
  c.fill(new Path2D(LOGO.body), "evenodd");
  const glass = target.createLinearGradient(0, 7, 0, 22);
  LOOKS[look].lens.forEach((color, at) => glass.addColorStop(at, color));
  target.fillStyle = glass;
  target.fill(new Path2D(LOGO.screen));
  target.resetTransform();
  c.resetTransform();
  polish(ink, target, look, 41 * scale, {});
}

window.logo = ({ look, width, height }) => {
  const [canvas, c] = sheet(width * DENSITY, height * DENSITY);
  const scale = (canvas.width * 0.964) / LOGO.width;
  drawLogo(c, look, canvas.width * 0.018, canvas.height * 0.012, scale);
  return finish(canvas);
};
// lines: the text. solid: the words to polish, when the rest should stay flat. mark: whether the logo leads.
// Give either the size of the type in pixels (em) or the width of the picture. pad, above and below are the space
// around the baseline, in em.
window.words = ({ look, lines, solid, mark = false, em, width, tight = 0.04, pad = 0.12, above = 0.95, below = 0.35 }) => {
  const [, probe] = sheet(1, 1);
  const type = (c, size) => {
    c.font = `${size}px Manrope`;
    c.letterSpacing = `${-tight * size}px`;
  };
  type(probe, 1000);
  const lead = mark ? 1.03 : 0;
  const measure = (text) => probe.measureText(text).width / 1000;
  const wide = lead + Math.max(...lines.map(measure)) + 2 * pad;
  const size = em ? em * DENSITY : (width * DENSITY) / wide;
  const even = (value) => 2 * Math.round((value * size) / 2);
  const [canvas, c] = sheet(even(wide), even(above + below + (lines.length - 1) * 0.98));
  const [ink, i] = sheet(canvas.width, canvas.height);
  for (const context of [c, i]) type(context, size);
  c.fillStyle = "#04201f";
  i.lineJoin = "round";
  i.lineWidth = FAT.fat * size;
  lines.forEach((line, row) => {
    const y = (above + row * 0.98) * size;
    for (const { 0: word, index } of line.matchAll(/\S+/g)) {
      const x = (pad + lead + measure(line.slice(0, index))) * size;
      const name = word.replace(/\W+$/, "");
      if (solid && !solid.includes(name)) c.fillText(word, x, y);
      else {
        const text = solid ? name : word;
        i.fillText(text, x, y);
        i.strokeText(text, x, y);
        if (text !== word) c.fillText(word.slice(text.length), x + measure(text) * size, y);
      }
    }
  });
  polish(ink, c, look, size, FAT);
  if (mark) drawLogo(c, look, pad * size, (above - 0.72) * size, 0.0152 * size);
  return finish(canvas);
};
