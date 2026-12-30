// The logo and the name as solid metal, lit like the box. lib/logo.json and the site's own font give the shapes.
import * as THREE from "three";
import { SVGLoader } from "three/addons/loaders/SVGLoader.js";
import { TTFLoader } from "three/addons/loaders/TTFLoader.js";
import { Font } from "three/addons/loaders/FontLoader.js";

const logo = await (await fetch("/logo.json")).json();
document.fonts.add(await new FontFace("Manrope", "url(/font.ttf)").load());
const EM = 100 / 72; // three.js measures type in points
const font = new Font(new TTFLoader().parse(await (await fetch("/font.ttf")).arrayBuffer()));
const shapesOf = (d) => new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" d="${d}"/></svg>`).paths.flatMap((path) => SVGLoader.createShapes(path));

// What the metal reflects: a bright sky, a dark horizon and the floor's color, with two hard strips of light.
function room(stops, strips) {
  const canvas = Object.assign(document.createElement("canvas"), { width: 2048, height: 1024 });
  const c = canvas.getContext("2d");
  const sky = c.createLinearGradient(0, 0, 0, 1024);
  stops.forEach(([at, color]) => sky.addColorStop(at, color));
  c.fillStyle = sky;
  c.fillRect(0, 0, 2048, 1024);
  for (const [x, y, w, h, color, blur] of strips) {
    c.filter = `blur(${blur}px)`;
    c.fillStyle = color;
    c.fillRect(x * 2048, y * 1024, w * 2048, h * 1024);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.mapping = THREE.EquirectangularReflectionMapping;
  return map;
}
const STRIPS = [[0, 0.1, 1, 0.09, "#ffffff", 10], [0.52, 0.2, 0.07, 0.36, "#ffffff", 12], [0.9, 0.2, 0.05, 0.4, "#c9fffb", 10]];
const METALS = {
  // For the dark page and the footer
  silver: { room: room([[0, "#ffffff"], [0.34, "#f2fbfa"], [0.46, "#b9d3d2"], [0.5, "#7fa9aa"], [0.535, "#1f555a"], [0.62, "#86c3c5"], [0.78, "#cdf5f2"], [1, "#ffffff"]], STRIPS), color: "#f4fffe", side: "#5fa3a5", glass: "#4fe3ea" },
  // For the light page
  steel: { room: room([[0, "#ffffff"], [0.34, "#4aa3a5"], [0.46, "#0b5054"], [0.5, "#033236"], [0.535, "#010d0e"], [0.62, "#053a3e"], [0.78, "#17777a"], [1, "#5fd0cd"]], STRIPS), color: "#f4fffe", side: "#08292b", glass: "#ffffff" },
};

// How far each pixel is inside the ink, squared (Felzenszwalb and Huttenlocher).
function inside(ink, w, h) {
  const far = 1e12;
  const field = Float64Array.from(ink, (value) => (value > 127 ? far : 0));
  const line = (start, step, n) => {
    const f = new Float64Array(n), at = new Int32Array(n), edge = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) f[i] = field[start + i * step];
    let k = 0;
    edge[0] = -Infinity;
    edge[1] = Infinity;
    for (let q = 1; q < n; q++) {
      let cross;
      do cross = (f[q] + q * q - f[at[k]] - at[k] * at[k]) / (2 * q - 2 * at[k]); while (cross <= edge[k] && --k > -1);
      at[++k] = q;
      edge[k] = cross;
      edge[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < n; q++) {
      while (edge[k + 1] < q) k++;
      field[start + q * step] = (q - at[k]) ** 2 + f[at[k]];
    }
  };
  for (let x = 0; x < w; x++) line(x, w, h);
  for (let y = 0; y < h; y++) line(y * w, 1, w);
  return field;
}
function soften(field, w, h, r) {
  for (let pass = 0; pass < 3; pass++)
    for (const [lines, n, across, along] of [[h, w, w, 1], [w, h, 1, w]])
      for (let l = 0; l < lines; l++) {
        const row = Float64Array.from({ length: n }, (_, i) => field[l * across + i * along]);
        let sum = 0;
        for (let i = -r; i <= r; i++) sum += row[Math.min(n - 1, Math.max(0, i))];
        for (let i = 0; i < n; i++) {
          field[l * across + i * along] = sum / (2 * r + 1);
          sum += row[Math.min(n - 1, i + r + 1)] - row[Math.max(0, i - r)];
        }
      }
}
// Rounds the front like a pillow: a picture of which way the surface points, measured from the outlines.
function pillow(parts, [x0, y0, x1, y1], round) {
  const k = Math.min(12, 4096 / (x1 - x0)), w = Math.ceil((x1 - x0) * k), h = Math.ceil((y1 - y0) * k);
  const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
  const c = canvas.getContext("2d", { willReadFrequently: true });
  for (const { letter, shapes, x, y, scale, flip } of parts) {
    // The font's strokes overlap, and text filled by the browser merges them.
    if (letter) {
      c.setTransform(k, 0, 0, k, (x - x0) * k, (y1 - y) * k);
      c.font = `${100 * EM * scale}px Manrope`;
      c.fillText(letter, 0, 0);
      continue;
    }
    c.setTransform(k * scale, 0, 0, -k * scale * flip, (x - x0) * k, (y1 - y) * k);
    for (const shape of shapes) {
      const { shape: outer, holes } = shape.extractPoints(24);
      c.beginPath();
      for (const ring of [outer, ...holes]) ring.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
      c.fill("evenodd");
    }
  }
  const pixels = c.getImageData(0, 0, w, h);
  const high = inside(pixels.data.filter((_, i) => i % 4 === 3), w, h);
  const R = round * k;
  for (let i = 0; i < high.length; i++) high[i] = R * Math.sqrt(1 - (1 - Math.min(1, Math.sqrt(high[i]) / R)) ** 2);
  soften(high, w, h, Math.round(k * 0.45));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const dx = (high[y * w + Math.min(w - 1, x + 1)] - high[y * w + Math.max(0, x - 1)]) / 2;
      const dy = (high[Math.max(0, y - 1) * w + x] - high[Math.min(h - 1, y + 1) * w + x]) / 2;
      const n = 1 / Math.hypot(dx, dy, 1);
      pixels.data.set([127.5 - dx * n * 127.5, 127.5 - dy * n * 127.5, 127.5 + n * 127.5, 255], i * 4);
    }
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.putImageData(pixels, 0, 0);
  const map = new THREE.CanvasTexture(canvas);
  map.anisotropy = 16;
  return map;
}

// mark: whether the logo leads. text: the words after it, if any, where | starts a new line. solid: the words to
// draw in metal, when the rest should stay flat. width: the picture's width in pixels. over: the picture lies over the
// same word of live text, so its letters stand where the browser puts them and `width` is one em (see solid.css).
window.letters = ({ metal, mark = true, text = "", solid, tight = 0.052, width, over = false, lean = 0.16, depth = 9 }) => {
  const { room: env, color, side, glass } = METALS[metal];
  const parts = [];
  const type = document.createElement("canvas").getContext("2d");
  type.font = "1000px Manrope";
  type.letterSpacing = "-40px";
  const wide = (word) => type.measureText(word).width / 1000;
  const big = text ? 1.12 : 1;
  const top = logo.height * big - (text ? 3 : 0);
  if (mark) for (const d of [logo.handle, logo.body]) parts.push({ shapes: shapesOf(d), x: 0, y: top, scale: big, flip: -1 });
  if (text) {
    const size = 66;
    let x = mark ? logo.width * 1.42 : 0;
    let y = 0;
    const metalAt = [...text].map(() => !solid);
    for (const word of solid ?? []) metalAt.fill(true, text.indexOf(word), text.indexOf(word) + word.length);
    for (const [index, letter] of [...text].entries()) {
      if (letter === "|") {
        x = 0;
        y -= size * EM * 0.98;
        continue;
      }
      if (over) x = (wide(text.slice(0, index + 1)) - wide(letter)) * size * EM;
      if (letter !== " ") parts.push({ letter, flat: !metalAt[index], shapes: font.generateShapes(letter, 100), x, y, scale: size / 100, flip: 1 });
      x += (font.data.glyphs[letter].ha * size) / font.data.resolution - size * tight;
    }
  }
  const group = new THREE.Group();
  const add = ({ letter, shapes, x, y, scale, flip }, deep, bevel, materials) => {
    // A bevel would show where the strokes of a letter overlap.
    const solid = new THREE.ExtrudeGeometry(shapes, { depth: deep / scale, curveSegments: 24, bevelEnabled: !letter, bevelThickness: bevel / scale, bevelSize: (bevel * 0.5) / scale, bevelOffset: (-bevel * 0.5) / scale, bevelSegments: 6 });
    const mesh = new THREE.Mesh(solid, materials);
    mesh.scale.set(scale, scale * flip, scale);
    mesh.position.set(x, y, 0);
    group.add(mesh);
    return mesh;
  };
  const metalOf = (more) => new THREE.MeshPhysicalMaterial({ metalness: 1, envMap: env, side: THREE.DoubleSide, ...more });
  const front = metalOf({ color, roughness: 0.1, envMapIntensity: 1.2 });
  const wall = metalOf({ color: side, roughness: 0.28 });
  const ink = new THREE.MeshBasicMaterial({ color: "#04201f", side: THREE.DoubleSide });
  const metals = parts.map((part) => (part.flat ? add(part, 0.1, 0, ink) : add(part, depth, 0.7, [front, wall])));
  const lens = new THREE.MeshPhysicalMaterial({ color: glass, emissive: glass, emissiveIntensity: 0.5, roughness: 0.08, clearcoat: 1, envMap: env, envMapIntensity: 0.4, side: THREE.DoubleSide });
  if (mark) add({ shapes: shapesOf(logo.screen), x: 0, y: top, scale: big, flip: -1 }, depth * 0.5, 1.2, lens);

  const bounds = new THREE.Box3().setFromObject(group);
  const frame = [bounds.min.x - 1, bounds.min.y - 1, bounds.max.x + 1, bounds.max.y + 1];
  front.normalMap = pillow(parts, frame, text ? 5.6 : 6.2);
  front.normalMapType = THREE.ObjectSpaceNormalMap;
  for (const mesh of metals) {
    // Flipped parts keep the picture's own directions, so bake the flip into the shape.
    mesh.updateMatrix();
    mesh.geometry.applyMatrix4(mesh.matrix);
    mesh.position.set(0, 0, 0);
    mesh.scale.set(1, 1, 1);
    const at = mesh.geometry.attributes.position;
    const uv = mesh.geometry.attributes.uv;
    for (let i = 0; i < at.count; i++) uv.setXY(i, (at.getX(i) - frame[0]) / (frame[2] - frame[0]), (at.getY(i) - frame[1]) / (frame[3] - frame[1]));
  }
  const scene = new THREE.Scene();
  scene.add(group);
  const middle = bounds.getCenter(new THREE.Vector3());
  group.position.sub(middle);
  const turn = new THREE.Group();
  turn.add(group);
  turn.rotation.x = lean;
  scene.add(turn);
  scene.add(new THREE.HemisphereLight("#ffffff", "#1b6d70", 1.2));
  const sun = new THREE.DirectionalLight("#ffffff", 2.6);
  sun.position.set(-160, 260, 240);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(16, 1, 1, 6000);
  const size = bounds.getSize(new THREE.Vector3());
  const span = size.x * 1.05;
  camera.position.z = span / 2 / Math.tan(THREE.MathUtils.degToRad(8));
  const ratio = (size.x * 1.05) / (size.y * Math.cos(lean) + (depth + 6) * Math.sin(Math.abs(lean)) + size.x * 0.03);
  camera.aspect = ratio;
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(8)) / ratio));
  camera.updateProjectionMatrix();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  const across = over ? Math.ceil(wide(text) * width) : width;
  renderer.setSize(across * 2, Math.round((across * 2) / ratio));
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.render(scene, camera);
  // Drawn at twice the size and halved, so thin highlights stay smooth.
  const small = Object.assign(document.createElement("canvas"), over ? { width: Math.round((wide(text) + 0.24) * width), height: Math.round(1.3 * width) } : { width, height: Math.round(width / ratio) });
  const c = small.getContext("2d");
  c.imageSmoothingQuality = "high";
  if (over) {
    // Finds the word's start, end and height on the drawing, then lays them on the live word's.
    scene.updateMatrixWorld(true);
    const em = 66 * EM;
    const seen = (x, y) => {
      const p = group.localToWorld(new THREE.Vector3(x * em, y * em, depth)).project(camera);
      return [((p.x + 1) / 2) * renderer.domElement.width, ((1 - p.y) / 2) * renderer.domElement.height];
    };
    const [[left, base], [right], [, high]] = [seen(0, 0), seen(wide(text), 0), seen(wide(text) / 2, 0.54)];
    c.setTransform((wide(text) * width) / (right - left), 0, 0, (0.54 * width) / (base - high), 0.12 * width, 0.95 * width);
    c.drawImage(renderer.domElement, -left, -base);
  } else c.drawImage(renderer.domElement, 0, 0, small.width, small.height);
  renderer.dispose();
  return small.toDataURL("image/png");
};
