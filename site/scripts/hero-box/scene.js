// The hero's box as a 3D object: the one on Kevin's portfolio card, seen in the
// hero's isometric projection. One unit is one unit of the hero's 620 x 500 view box.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const ACCENT = "#168b90", INK = "#151515";
const X = 147, Y = 72, Z = 110, FRONT = Z / 2;
// The view box rectangle that the picture covers. page.tsx places it there.
const RECT = { x: 76, y: 276, w: 240, h: 220 };
const LOGO = "M4 1h54l-2 7 7 5-4 9 4 7-7 14H5l2-7-6-5 4-9-4-7L4 1Zm7 33h6l11-24h-6L11 34Zm19-24h6v19h4v5H30V10Zm13 0h14v6h-8v3h8v15H43v-6h8v-3h-8V10Z";

function canvasTexture(w, h, draw) {
  const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(w), height: Math.round(h) });
  draw(canvas.getContext("2d"), canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 16;
  return texture;
}

// A painted studio: a softbox at the front left, strips behind both sides, a ceiling light and a dim teal floor.
const studio = canvasTexture(2048, 1024, (c, W, H) => {
  const base = c.createLinearGradient(0, 0, 0, H);
  [[0, "#2c3332"], [0.5, "#0e1111"], [0.62, "#0b1414"], [1, "#0f3d3b"]].forEach(([at, color]) => base.addColorStop(at, color));
  c.fillStyle = base;
  c.fillRect(0, 0, W, H);
  const soft = (u0, u1, v0, v1, color, blur) => {
    c.filter = `blur(${blur}px)`;
    c.fillStyle = color;
    c.fillRect(u0 * W, v0 * H, (u1 - u0) * W, (v1 - v0) * H);
  };
  soft(0.8, 0.97, 0.13, 0.36, "#ffffff", 18);
  soft(0.7, 0.8, 0.2, 0.33, "#9a9a98", 24);
  soft(0.355, 0.39, 0.18, 0.52, "#7ff3ec", 8);
  soft(0.11, 0.14, 0.16, 0.52, "#e8f4f2", 8);
  soft(0, 1, 0, 0.05, "#b9bdbc", 10);
  soft(0.58, 0.66, 0.3, 0.44, "#5d6261", 20);
});
studio.mapping = THREE.EquirectangularReflectionMapping;

const material = (options, reflection) => {
  const m = new THREE.MeshPhysicalMaterial({ ...options, envMap: studio, envMapIntensity: reflection });
  m.envMapRotation.set(0, TURN, 0);
  return m;
};
const TURN = 1.8;

const box = new THREE.Group();
const add = (geometry, mat, [x, y, z], turn) => {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(x, y, z);
  if (turn) mesh.rotation.x = turn;
  mesh.castShadow = mesh.receiveShadow = true;
  box.add(mesh);
  return mesh;
};

const shell = (color, reflection = 4) => material({ color, roughness: 0.4, clearcoat: 0.75, clearcoatRoughness: 0.16 }, reflection);
const side = shell("#1c1c1b");
add(new RoundedBoxGeometry(X, Y, Z, 8, 5), [side, side, shell("#262624"), side, shell("#121211"), side], [0, Y / 2, 0]);
for (const x of [-58, 58]) for (const z of [-42, 42]) add(new THREE.CylinderGeometry(6, 6.5, 3.2, 32), shell("#0a0a0a", 0.2), [x, -1.4, z]);

// A raised bezel round a screen set into the front.
const bezelMaterial = material({ color: "#2b2c2b", roughness: 0.3, metalness: 0.55, clearcoat: 0.6, clearcoatRoughness: 0.1 }, 1.1);
function rounded(path, w, h, r) {
  path.moveTo(-w / 2 + r, -h / 2);
  path.lineTo(w / 2 - r, -h / 2).quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  path.lineTo(w / 2, h / 2 - r).quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  path.lineTo(-w / 2 + r, h / 2).quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  path.lineTo(-w / 2, -h / 2 + r).quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return path;
}
function screen([x0, y0, x1, y1], scale, glow, draw) {
  const w = x1 - x0, h = y1 - y0, x = (x0 + x1) / 2, y = (y0 + y1) / 2;
  const map = canvasTexture(w * scale, h * scale, draw);
  const glass = material({ map, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: glow, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 }, 0.45);
  add(new THREE.PlaneGeometry(w, h), glass, [x, y, FRONT + 0.35]);
  const outline = rounded(new THREE.Shape(), w + 5, h + 5, 3);
  outline.holes.push(rounded(new THREE.Path(), w, h, 1.2));
  add(new THREE.ExtrudeGeometry(outline, { depth: 1.1, bevelThickness: 0.5, bevelSize: 0.45, bevelSegments: 3, curveSegments: 10 }), bezelMaterial, [x, y, FRONT]);
}

screen([-67, 30, 33, 66], 24, 0.55, (c, W, H) => {
  const ground = c.createLinearGradient(0, 0, W * 0.3, H);
  ground.addColorStop(0, "#dcfbf8");
  ground.addColorStop(1, "#b6ebe7");
  c.fillStyle = ground;
  c.fillRect(0, 0, W, H);
  const s = (H * 0.76) / (43 * 0.62);
  c.save();
  c.translate((W - 64 * s) / 2, (H - 44 * 0.62 * s) / 2);
  c.scale(s, s * 0.62);
  c.fillStyle = INK;
  c.fill(new Path2D(LOGO), "evenodd");
  c.restore();
  const shade = c.createLinearGradient(0, 0, 0, H * 0.16);
  shade.addColorStop(0, "rgba(0,30,32,.42)");
  shade.addColorStop(1, "rgba(0,30,32,0)");
  c.fillStyle = shade;
  c.fillRect(0, 0, W, H * 0.16);
});

// The readout prints a recorded run: three results in 0.73 s (lib/traces.ts).
screen([39.5, 6, 66.5, 66], 40, 0.95, (c, W, H) => {
  const k = 40, cyan = "#5cc2e0";
  c.fillStyle = "#071112";
  c.fillRect(0, 0, W, H);
  c.textAlign = "center";
  const print = (text, y, size, weight) => {
    c.font = `${weight} ${size * k}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
    const fit = Math.min(1, (W * 0.8) / c.measureText(text).width);
    c.font = c.font.replace(/[\d.]+px/, `${size * k * fit}px`);
    c.shadowColor = cyan;
    c.shadowBlur = 0.5 * k;
    c.fillStyle = "#d8fbff";
    c.fillText(text, W * 0.52, y * k);
  };
  print("0.73s", 15, 11.5, 900);
  print("3 results", 24.5, 6.6, 800);
  [28.5, 39, 49.5].forEach((y, index) => {
    const size = 9 * k, left = W * 0.13, bar = left + size * 1.05 + W * 0.07;
    c.shadowBlur = 0;
    c.fillStyle = "#e0703f";
    c.beginPath();
    c.roundRect(left, y * k, size * 1.05, size, size * 0.22);
    c.fill();
    c.fillStyle = "#ffffff";
    c.font = `900 ${size}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
    c.fillText(String(index + 1), left + size * 0.525, y * k + size * 0.86);
    c.fillStyle = cyan;
    c.beginPath();
    c.roundRect(bar, y * k + size * 0.32, W * 0.91 - bar, size * 0.36, size * 0.16);
    c.fill();
  });
});

const dome = (radius) => new THREE.SphereGeometry(radius, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2);
const lamp = (color, glow) => material({ color, emissive: color, emissiveIntensity: glow, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 }, 1);

// One lamp for each engine. The recorded run used DuckDuckGo, so its lamp is lit.
["#4285f4", "#087d9b", "#fb542b", "#d9663d"].forEach((color, index) => {
  const x = -61 + index * 9, lit = index === 3;
  add(new THREE.CylinderGeometry(4.4, 4.4, 1.6, 40), bezelMaterial, [x, 17.5, FRONT + 0.6], Math.PI / 2);
  add(dome(3.4), lamp(lit ? color : new THREE.Color(color).multiplyScalar(0.7), lit ? 2.2 : 0.12), [x, 17.5, FRONT + 1.3], Math.PI / 2).scale.y = 0.55;
});

const slot = new THREE.MeshStandardMaterial({ color: "#020202", roughness: 0.9 });
const lit = new THREE.MeshStandardMaterial({ color: ACCENT, emissive: ACCENT, emissiveIntensity: 1.1, roughness: 0.4 });
for (const y of [19.5, 15, 10.5]) {
  add(new THREE.BoxGeometry(59, 1.8, 0.6), slot, [3.5, y, FRONT + 0.05]);
  add(new THREE.BoxGeometry(59, 0.7, 0.9), lit, [3.5, y - 1.1, FRONT + 0.25]);
}

// The lit groove and three lights leave the middle of the top free for the agent's mark.
const groove = { x0: -57, x1: 57, z0: -39, z1: 39 };
for (const z of [groove.z0, groove.z1]) add(new THREE.BoxGeometry(groove.x1 - groove.x0 + 1.3, 0.35, 1.3), lit, [0, Y + 0.12, z]);
for (const x of [groove.x0, groove.x1]) add(new THREE.BoxGeometry(1.3, 0.35, groove.z1 - groove.z0), lit, [x, Y + 0.12, 0]);
[[ACCENT, 1.6], ["#9a9b96", 0], ["#777873", 0]].forEach(([color, glow], index) => {
  const at = [45, Y + 0.8, -18 + index * 18];
  add(new THREE.CylinderGeometry(6, 6.2, 1.6, 40), shell(glow ? "#0d6f74" : "#454642", 0.6), at);
  add(dome(5.8), lamp(color, glow), [at[0], at[1] + 0.7, at[2]]).scale.y = 0.42;
});

const scene = new THREE.Scene();
scene.add(box, new THREE.HemisphereLight("#ffffff", "#2f5553", 0.35));
const light = (color, intensity, at, shadow) => {
  const l = new THREE.DirectionalLight(color, intensity);
  l.position.set(...at);
  if (shadow) {
    l.castShadow = true;
    l.shadow.mapSize.set(4096, 4096);
    Object.assign(l.shadow.camera, { left: -140, right: 140, top: 140, bottom: -140, near: 1, far: 1200 });
    l.shadow.bias = -0.0003;
    l.shadow.normalBias = 0.4;
  }
  scene.add(l);
};
light("#ffffff", 1.8, [-220, 480, 330], true);
light("#7ff3ec", 2.6, [330, 110, 120]);
light("#e8fffd", 1.4, [-420, 200, -120]);

// True isometric, enlarged so that a unit along any edge measures one unit in the view box.
// The top's front corner sits at 179,412 there.
const unit = Math.sqrt(2 / 3);
const corner = new THREE.Vector3(-X / 2, Y, FRONT);
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2000);
camera.position.copy(corner).add(new THREE.Vector3(-500, 500, 500));
camera.lookAt(corner);
Object.assign(camera, { left: (RECT.x - 179) * unit, right: (RECT.x + RECT.w - 179) * unit, top: (412 - RECT.y) * unit, bottom: (412 - RECT.y - RECT.h) * unit });
camera.updateProjectionMatrix();

const scale = 8;
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(RECT.w * scale, RECT.h * scale);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.render(scene, camera);
document.body.append(renderer.domElement);
window.picture = renderer.domElement.toDataURL("image/png");
