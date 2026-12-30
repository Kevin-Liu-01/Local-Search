// Pictures of the box for the page. The two front views look straight at the machine through a shifted lens, so its
// face stays a true rectangle while its top and side run back: the page can lay real controls on the glass. The third
// view turns the box and is only a picture.
import * as THREE from "three";
import { box, DEMO, drawMain, drawSide, TALL, WIDE } from "./device.js";
const MARKS = ["claude", "codex", "cursor-mono", "openclaw", "google", "bing", "brave", "duckduckgo"];
document.fonts.add(await new FontFace("Manrope", "url(/font.ttf)").load());
const marks = await Promise.all(
  MARKS.map(async (name) => {
    const mark = new Image();
    mark.src = `/brand/${name}.svg`;
    await mark.decode();
    return mark;
  }),
);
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
// The room the box reflects. Its floor and far wall take the color of the page behind the picture.
function studio(room) {
  const k = canvas(2048, 1024, (c, W, H) => {
    const g = c.createLinearGradient(0, 0, 0, H);
    room.forEach(([a, q]) => g.addColorStop(a, q));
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
const ROOMS = {
  light: [
    [0, "#4f8f8d"],
    [0.46, "#1a3434"],
    [0.56, "#123030"],
    [1, "#2f9a96"],
  ],
  dark: [
    [0, "#3a4341"],
    [0.46, "#141a1a"],
    [0.56, "#0b1212"],
    [1, "#0f3f3d"],
  ],
};
// frame: the part of the plane z = Z, in box units, that fills the picture. eye: where the camera stands.
const Z = 57.6;
const VIEWS = {
  wide: { layout: WIDE, eye: [0, 116, 430], frame: [-83, -5.5, 83, 92.5], scale: 15 },
  demo: { layout: DEMO, eye: [0, 116, 430], frame: [-83, -5.5, 83, 92.5], scale: 15 },
  tall: { layout: TALL, eye: [0, 208, 430], frame: [-49, -5.5, 49, 162.5], scale: 12 },
  turned: { layout: WIDE, turn: { at: [250, 170, 400], to: [3, 74, 0], fov: 26 }, size: [1800, 1760] },
};
const project = ([ex, ey, ez], [x, y, z]) => {
  const k = (ez - Z) / (ez - z);
  return [ex + (x - ex) * k, ey + (y - ey) * k, k];
};
// Where the live parts sit in a front view, in percent of the picture
window.places = (name) => {
  const { layout: L, eye, frame } = VIEWS[name],
    [x0, y0, x1, y1] = frame,
    W = x1 - x0,
    H = y1 - y0,
    pc = (v) => Math.round(v * 1000) / 10,
    rect = ({ x, y, w, h, z }) => {
      const [a, t] = project(eye, [x - w / 2, y + h / 2, z]),
        [b, u] = project(eye, [x + w / 2, y - h / 2, z]);
      return { left: pc((a - x0) / W), top: pc((y1 - t) / H), width: pc((b - a) / W), height: pc((t - u) / H) };
    },
    spot = (x, y, z, r) => {
      const [a, b, k] = project(eye, [x, y, z]);
      return { left: pc((a - x0) / W), top: pc((y1 - b) / H), width: pc((2 * r * k) / W) };
    };
  return {
    ratio: Math.round((W / H) * 1000) / 1000,
    screen: rect(L.screen),
    side: rect(L.side),
    lamps: [0, 1, 2, 3].map((i) => spot(L.lamps.x + i * L.lamps.step, L.lamps.y, 59.5, 3.75 * L.lamps.k)),
    plugs: L.plugs.map((x) => spot(x, L.body[1] + 16, -44.5, 9)),
  };
};
// One spring of the wide view by itself. components/box.tsx cuts it into slices and bends them.
const SPRING = { w: 10.4, h: 11, foot: 6.8 }; // its frame, and where that starts above the body
window.picture = (name, theme) => {
  const spring = name === "spring",
    view = VIEWS[spring ? "wide" : name],
    live = !view.turn,
    L = view.layout,
    env = studio(ROOMS[theme]),
    scene = new THREE.Scene(),
    group = new THREE.Group();
  scene.add(group);
  const mat = (o, k = 1) => {
      const m = new THREE.MeshPhysicalMaterial({ ...o, envMap: env, envMapIntensity: k });
      m.envMapRotation.set(0, 1.8, 0);
      return m;
    },
    braid = tex(
      canvas(64, 64, (c, w, h) => {
        c.fillStyle = "#5f6866";
        c.fillRect(0, 0, w, h);
        for (let i = -2; i < 4; i++)
          for (const [q, l, a, b] of [
            ["#262d2c", 9, 0, 64],
            ["#aab4b1", 3, 64, 0],
          ]) {
            c.strokeStyle = q;
            c.lineWidth = l;
            c.beginPath();
            c.moveTo(i * 32 + a, 0);
            c.lineTo(i * 32 + b, 64);
            c.stroke();
          }
      }),
    );
  braid.wrapS = braid.wrapT = THREE.RepeatWrapping;
  braid.repeat.set(70, 3);
  const show = ({ w, h }, draw, s) => {
    const map = tex(canvas(w * 22, h * 22, (c, a, b) => draw(c, a, b, s)));
    return mat(
      {
        map,
        emissive: "#fff",
        emissiveMap: map,
        emissiveIntensity: live ? 0.72 : 0.62,
        roughness: 0.16,
        clearcoat: 1,
        clearcoatRoughness: 0.04,
      },
      live ? 0.12 : 0.4,
    );
  };
  const M = {
    shell: mat({ color: "#191a1a", roughness: 0.36, clearcoat: 0.85, clearcoatRoughness: 0.12 }, 4.6),
    plate: mat({ color: "#1b1d1c", roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.18 }, 3.4),
    frame: mat({ color: "#121413", roughness: 0.28, metalness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.08 }, 2.2),
    tower: mat({ color: "#151716", roughness: 0.3, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 }, 3),
    lip: mat({ color: "#0d5d60", roughness: 0.4 }, 1),
    steel: mat({ color: "#b9c2c0", roughness: 0.24, metalness: 1 }, 1.7),
    teal: mat({ color: "#1ba2a4", roughness: 0.3, metalness: 0.55, clearcoat: 0.6 }, 1.9),
    glow: mat({ color: "#168b90", emissive: "#2fd0d2", emissiveIntensity: 1.2, roughness: 0.5 }, 0.4),
    dark: mat({ color: "#060808", roughness: 0.8 }, 0.4),
    rubber: mat({ color: "#0a0b0b", roughness: 0.9 }, 0.3),
    cable: mat({ color: "#ffffff", map: braid, roughness: 0.45, metalness: 0.7 }, 1.8),
    screen: show(L.screen, drawMain, { bare: live }),
    screen2: show(L.side, drawSide, { blank: live }),
    block: mat({ color: "#ffffff", emissive: "#ffffff", emissiveIntensity: 0.18, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 }, 0.9),
  };
  marks.forEach((mark, i) => {
    const map = tex(canvas(512, 512, (c, w, h) => c.drawImage(mark, 0, 0, w, h)));
    M[i < 4 ? `agent${i}` : `engine${i - 4}`] = mat({ map, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.3, transparent: true, roughness: 0.4 }, 0.3);
  });
  // Each lamp carries the mark of a search engine, so it is plain white glass.
  for (let i = 0; i < 4; i++)
    M["lamp" + i] = mat({ color: "#f3fbfa", emissive: "#dff7f4", emissiveIntensity: 0.75, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03 }, 0.5);
  ["#f0733c", "#a4aaa7", "#7f8683"].forEach(
    (q, i) =>
      (M["button" + i] = mat(
        {
          color: q,
          emissive: i ? "#000" : "#f0733c",
          emissiveIntensity: i ? 0 : 0.5,
          roughness: 0.2,
          clearcoat: 1,
          clearcoatRoughness: 0.05,
        },
        1.3,
      )),
  );
  // In the box's own picture a spring only casts its shadow.
  M.spring = spring ? M.steel : new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  for (const { kind, g } of box({ cables: live ? "none" : "agents", layout: L })) {
    if (spring && kind !== "spring") continue;
    const m = new THREE.Mesh(g, M[kind]);
    m.castShadow = kind !== "glow" && !/^(agent|engine)/.test(kind);
    // The frame's shadow would draw a line across the live controls.
    m.receiveShadow = m.castShadow && !(live && kind.startsWith("screen"));
    group.add(m);
  }
  scene.add(new THREE.HemisphereLight("#ffffff", "#2f5553", theme === "light" ? 0.7 : 0.35));
  const light = (q, k, at, sh) => {
    const l = new THREE.DirectionalLight(q, k);
    l.position.set(...at);
    if (sh) {
      l.castShadow = true;
      l.shadow.mapSize.set(4096, 4096);
      Object.assign(l.shadow.camera, { left: -170, right: 170, top: 170, bottom: -170, near: 1, far: 1200 });
      l.shadow.bias = -0.0004;
      l.shadow.normalBias = 0.25;
      l.shadow.radius = 5;
    }
    scene.add(l);
  };
  light("#ffffff", 2.1, [-220, 480, 330], true);
  light("#7ff3ec", 2.2, [330, 110, 120]);
  light("#e8fffd", 1.4, [-420, 200, -120]);
  let W, H, cam;
  if (view.turn) {
    [W, H] = view.size;
    cam = new THREE.PerspectiveCamera(view.turn.fov, W / H, 1, 3000);
    cam.position.set(...view.turn.at);
    cam.lookAt(...view.turn.to);
  } else {
    const x = L.plugs[1],
      y = L.body[1] + SPRING.foot,
      corner = (a, b) => project(view.eye, [a, b, -44.5]).slice(0, 2),
      [x0, y0, x1, y1] = spring ? [...corner(x - SPRING.w / 2, y), ...corner(x + SPRING.w / 2, y + SPRING.h)] : view.frame,
      scale = spring ? 24 : view.scale,
      [ex, ey, ez] = view.eye,
      near = 10,
      k = near / (ez - Z);
    W = Math.round((x1 - x0) * scale);
    H = Math.round((y1 - y0) * scale);
    cam = new THREE.Camera();
    cam.position.set(ex, ey, ez);
    cam.projectionMatrix.makePerspective((x0 - ex) * k, (x1 - ex) * k, (y1 - ey) * k, (y0 - ey) * k, near, 3000);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  }
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  r.setSize(W, H);
  r.toneMapping = THREE.NoToneMapping;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.render(scene, cam);
  return r.domElement.toDataURL("image/png");
};
