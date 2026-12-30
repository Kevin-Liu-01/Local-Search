// Pictures of the box in the hero's isometric projection. One unit of the model is one unit of the hero's
// 620 x 500 view box, and the top's front corner sits at 179,412 there. page.tsx places the picture at RECT.
import * as THREE from "three";
import { box, drawMain, drawSide, SCREEN, SIDE } from "./device.js";
const canvas = (w, h, draw) => {
  const k = Object.assign(document.createElement("canvas"), { width: Math.round(w), height: Math.round(h) });
  draw(k.getContext("2d"), k.width, k.height);
  return k;
};
const tex = (k) => {
  const t = new THREE.CanvasTexture(k);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
};
function studio() {
  const k = canvas(2048, 1024, (c, W, H) => {
    const g = c.createLinearGradient(0, 0, 0, H);
    [
      [0, "#3a4341"],
      [0.46, "#141a1a"],
      [0.56, "#0b1212"],
      [1, "#0f3f3d"],
    ].forEach(([a, q]) => g.addColorStop(a, q));
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    const soft = (u0, u1, v0, v1, q, b) => {
      c.filter = `blur(${b}px)`;
      c.fillStyle = q;
      for (const o of [-1, 0, 1]) c.fillRect((u0 + o) * W, v0 * H, (u1 - u0) * W, (v1 - v0) * H);
    };
    soft(0.8, 0.97, 0.1, 0.34, "#ffffff", 16);
    soft(0.68, 0.77, 0.16, 0.42, "#a9b4b2", 22);
    soft(0.345, 0.385, 0.14, 0.55, "#8df7f0", 8);
    soft(0.1, 0.135, 0.14, 0.55, "#f1fbf9", 8);
    soft(0.5, 0.63, 0.24, 0.4, "#59605f", 24);
    soft(0, 1, 0, 0.05, "#cfd5d3", 10);
  });
  const t = tex(k);
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}
const RECT = { x: 64, y: 236, w: 264, h: 256 },
  SCALE = 8;
// idle: bare displays and unlit lamps, the ground that the page lights part by part
window.picture = (idle) => {
  const W = RECT.w * SCALE,
    H = RECT.h * SCALE,
    env = studio(),
    turn = 1.8,
    scene = new THREE.Scene(),
    group = new THREE.Group();
  scene.add(group);
  const mat = (o, k = 1) => {
      const m = new THREE.MeshPhysicalMaterial({ ...o, envMap: env, envMapIntensity: k });
      m.envMapRotation.set(0, turn, 0);
      return m;
    },
    braid = tex(
      canvas(64, 64, (c, w, h) => {
        c.fillStyle = "#5f6866";
        c.fillRect(0, 0, w, h);
        c.strokeStyle = "#262d2c";
        c.lineWidth = 9;
        for (let i = -2; i < 4; i++) {
          c.beginPath();
          c.moveTo(i * 32, 0);
          c.lineTo(i * 32 + 64, 64);
          c.stroke();
          c.strokeStyle = "#aab4b1";
          c.lineWidth = 3;
          c.beginPath();
          c.moveTo(i * 32 + 64, 0);
          c.lineTo(i * 32, 64);
          c.stroke();
          c.strokeStyle = "#262d2c";
          c.lineWidth = 9;
        }
      }),
    );
  braid.wrapS = braid.wrapT = THREE.RepeatWrapping;
  braid.repeat.set(70, 3);
  const s = { found: idle ? 0.001 : 3, bare: idle, clear: [0.06, 0.17] },
    show = (w, h, draw) => {
      const map = tex(canvas(w * 22, h * 22, (c, a, b) => draw(c, a, b, s)));
      return mat(
        {
          map,
          emissive: "#fff",
          emissiveMap: map,
          emissiveIntensity: 0.62,
          roughness: 0.16,
          clearcoat: 1,
          clearcoatRoughness: 0.04,
        },
        0.4,
      );
    };
  const lamps = ["#4285f4", "#12b3c4", "#fb542b", "#f7a262"],
    T = "#168b90";
  const M = {
    shell: mat({ color: "#191a1a", roughness: 0.36, clearcoat: 0.85, clearcoatRoughness: 0.12 }, 4.6),
    plate: mat({ color: "#1b1d1c", roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.18 }, 3.4),
    frame: mat({ color: "#121413", roughness: 0.28, metalness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.08 }, 2.2),
    tower: mat({ color: "#151716", roughness: 0.3, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 }, 3),
    lip: mat({ color: "#0d5d60", roughness: 0.4 }, 1),
    steel: mat({ color: "#b9c2c0", roughness: 0.24, metalness: 1 }, 1.7),
    teal: mat({ color: "#1ba2a4", roughness: 0.3, metalness: 0.55, clearcoat: 0.6 }, 1.9),
    glow: mat({ color: T, emissive: "#2fd0d2", emissiveIntensity: 1.2, roughness: 0.5 }, 0.4),
    dark: mat({ color: "#060808", roughness: 0.8 }, 0.4),
    rubber: mat({ color: "#0a0b0b", roughness: 0.9 }, 0.3),
    cable: mat({ color: "#ffffff", map: braid, roughness: 0.45, metalness: 0.7 }, 1.8),
    screen: show(SCREEN.w, SCREEN.h, drawMain),
    screen2: show(SIDE.w, SIDE.h, drawSide),
  };
  lamps.forEach(
    (q, i) =>
      (M["lamp" + i] = mat(
        {
          color: !idle ? q : new THREE.Color(q).multiplyScalar(0.3),
          emissive: q,
          emissiveIntensity: idle ? 0.04 : 1.6,
          roughness: 0.12,
          clearcoat: 1,
          clearcoatRoughness: 0.03,
        },
        1.4,
      )),
  );
  ["#23b9bd", "#a4aaa7", "#7f8683"].forEach(
    (q, i) =>
      (M["button" + i] = mat(
        {
          color: q,
          emissive: i ? "#000" : "#19c9cd",
          emissiveIntensity: i ? 0 : 0.7,
          roughness: 0.2,
          clearcoat: 1,
          clearcoatRoughness: 0.05,
        },
        1.3,
      )),
  );
  for (const { kind, g } of box({ cables: "short" })) {
    const m = new THREE.Mesh(g, M[kind]);
    m.castShadow = m.receiveShadow = !["glow"].includes(kind);
    group.add(m);
  }
  scene.add(new THREE.HemisphereLight("#ffffff", "#2f5553", 0.35));
  const light = (q, k, at, sh) => {
    const l = new THREE.DirectionalLight(q, k);
    l.position.set(...at);
    if (sh) {
      l.castShadow = true;
      l.shadow.mapSize.set(4096, 4096);
      Object.assign(l.shadow.camera, { left: -150, right: 150, top: 150, bottom: -150, near: 1, far: 1200 });
      l.shadow.bias = -0.0004;
      l.shadow.normalBias = 0.25;
      l.shadow.radius = 5;
    }
    scene.add(l);
  };
  light("#ffffff", 2.1, [-220, 480, 330], true);
  light("#7ff3ec", 2.2, [330, 110, 120]);
  light("#e8fffd", 1.4, [-420, 200, -120]);
  const corner = new THREE.Vector3(-73.5, 72, 55),
    unit = Math.sqrt(2 / 3),
    cam = new THREE.OrthographicCamera(
      (RECT.x - 179) * unit,
      (RECT.x + RECT.w - 179) * unit,
      (412 - RECT.y) * unit,
      (412 - RECT.y - RECT.h) * unit,
      1,
      2000,
    );
  cam.position.copy(corner).add(new THREE.Vector3(-500, 500, 500));
  cam.lookAt(corner);
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  r.setSize(W, H);
  r.toneMapping = THREE.NoToneMapping;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.render(scene, cam);
  return r.domElement.toDataURL("image/png");
};
