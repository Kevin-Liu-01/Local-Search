// The Local Search box as a real object: a stepped front, a display sunk in a deep frame, a readout tower, lamps in collars,
// a top plate with a lit channel, and four plugs.
// Units: 160 wide, 66 high, 110 deep. x right, y up, z to the front. The origin is the middle of the base.
import * as THREE from "three";
import LOGO from "./logo.json" with { type: "json" }; // lib/logo.json
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ---- a body made of rounded rectangles stacked along z. Each ring is [z, inset]; a step sharper than the crease keeps its edge
function outline(w, h, r, seg) {
  const p = [];
  for (const [cx, cy, a] of [
    [w / 2 - r, h / 2 - r, 0],
    [-w / 2 + r, h / 2 - r, 1],
    [-w / 2 + r, -h / 2 + r, 2],
    [w / 2 - r, -h / 2 + r, 3],
  ])
    for (let i = 0; i <= seg; i++) {
      const t = ((a + i / seg) * Math.PI) / 2;
      p.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]);
    }
  return p;
}
export function loft(w, h, r, rings, { seg = 8, back = true, front = true, crease = 0.72 } = {}) {
  const L = rings.map(([z, i, q]) => {
      const rr = Math.max(q ?? r - i, 0.02);
      return {
        z,
        i,
        p: outline(w - 2 * i, h - 2 * i, Math.min(rr, (w - 2 * i) / 2 - 0.01, (h - 2 * i) / 2 - 0.01), seg),
      };
    }),
    n = L[0].p.length,
    pos = [],
    nor = [];
  const slope = [];
  for (let k = 0; k < L.length - 1; k++) {
    const dz = L[k + 1].z - L[k].z,
      di = L[k + 1].i - L[k].i,
      l = Math.hypot(dz, di) || 1;
    slope.push([dz / l, di / l]);
  } // [outward, along z]
  const joint = (k, own) => {
    const a = slope[k - 1],
      b = slope[k];
    if (!a || !b || a[0] * b[0] + a[1] * b[1] < crease) return own;
    const x = a[0] + b[0],
      y = a[1] + b[1],
      l = Math.hypot(x, y);
    return [x / l, y / l];
  };
  const side = [];
  for (let j = 0; j < n; j++) {
    const c = Math.floor(j / (seg + 1)),
      t = ((c + (j % (seg + 1)) / seg) * Math.PI) / 2;
    side.push([Math.cos(t), Math.sin(t)]);
  }
  const put = (k, j, s) => {
    const q = L[k].p[j],
      d = side[j];
    pos.push(q[0], q[1], L[k].z);
    nor.push(d[0] * s[0], d[1] * s[0], s[1]);
  };
  for (let k = 0; k < L.length - 1; k++) {
    const s0 = joint(k, slope[k]),
      s1 = joint(k + 1, slope[k]);
    for (let j = 0; j < n; j++) {
      const m = (j + 1) % n;
      put(k, j, s0);
      put(k, m, s0);
      put(k + 1, m, s1);
      put(k, j, s0);
      put(k + 1, m, s1);
      put(k + 1, j, s1);
    }
  }
  const cap = (k, z) => {
    const p = L[k].p;
    for (let j = 0; j < n; j++) {
      const m = (j + 1) % n,
        a = p[j],
        b = p[m];
      for (const q of z > 0 ? [[0, 0], a, b] : [[0, 0], b, a]) {
        pos.push(q[0], q[1], L[k].z);
        nor.push(0, 0, z);
      }
    }
  };
  if (back) cap(0, -1);
  if (front) cap(L.length - 1, 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  return g;
}
// quarter-round from inset a at z0 to inset b at z1, bulging outward
export const round = (z0, z1, a, b, n = 6) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = ((i / n) * Math.PI) / 2;
    return [z0 + (z1 - z0) * Math.sin(t), a + (b - a) * (1 - Math.cos(t))];
  });
const under = (z0, z1, a, b, n = 6) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = ((i / n) * Math.PI) / 2;
    return [z0 + (z1 - z0) * (1 - Math.cos(t)), a + (b - a) * Math.sin(t)];
  });
export const lathe = (pts, seg = 40) => {
  const g = new THREE.LatheGeometry(
    pts.map(([r, y]) => new THREE.Vector2(r, y)),
    seg,
  ).toNonIndexed();
  return g;
};
const turned = (pts, seg) => lathe([...pts].reverse(), seg); // a profile written from the top outward
const plane = (w, h) => new THREE.PlaneGeometry(w, h).toNonIndexed();
const cyl = (a, b, h, n = 40) => new THREE.CylinderGeometry(a, b, h, n).toNonIndexed();
const flat = (g) => {
  const q = g.index ? g.toNonIndexed() : g;
  q.computeVertexNormals();
  return q;
};
// Where the parts sit. WIDE is the machine as it is; DEMO has lamps large enough to press; TALL is the same parts stacked
// for a phone.
export const WIDE = {
  body: [160, 66],
  plate: { x: -18, y: 33.2, w: 120, h: 60 },
  screen: { x: -18, y: 42, w: 108, h: 34, z: 57.6 },
  side: { x: 58, y: 31.5, w: 30, h: 57.4, z: 65.9 },
  lamps: { x: -65, y: 12.4, step: 11, k: 1 },
  vents: { x: 9, y: 16.5, w: 58, n: 3 },
  top: { w: 134, buttons: [16, 33, 50] },
  plugs: [-60, -20, 20, 60],
};
export const DEMO = {
  ...WIDE,
  lamps: { x: -65, y: 11.6, step: 21, k: 1.5 },
  vents: { x: 24.5, y: 15.7, w: 25, n: 3 },
};
export const TALL = {
  body: [90, 130],
  plate: { x: 0, y: 83, w: 86, h: 90 },
  screen: { x: 0, y: 92.5, w: 78, h: 62, z: 57.6 },
  side: { x: 0, y: 18.5, w: 78, h: 25.4, z: 65.9 },
  lamps: { x: -33, y: 47.4, step: 12.4, k: 1.16 },
  vents: { x: 27.5, y: 51.6, w: 20, n: 3 },
  top: { w: 74, buttons: [-8, 7, 22] },
  plugs: [-33, -11, 11, 33],
};

// cables: 'agents' plugs each one into the block of an agent, 'none' leaves the four springs for the page to fill
export const AGENT = { size: 35, depth: 11, at: [[-71, 140, -34], [-24, 152, -34], [24, 140, -34], [71, 152, -34]] };
export function box({ cables = "agents", layout = WIDE } = {}) {
  const { screen: SCREEN, side: SIDE, plate: PLATE, lamps: LAMPS, vents: VENTS, top: TOP } = layout,
    [BW, BH] = layout.body;
  const parts = [],
    add = (kind, g, at = [0, 0, 0], turn = [0, 0, 0], scale = 1) => {
      const m = new THREE.Matrix4().compose(
        V3(...at),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)),
        Array.isArray(scale) ? V3(...scale) : V3(scale, scale, scale),
      );
      const q = g.index ? g.toNonIndexed() : g.clone();
      q.applyMatrix4(m);
      parts.push({ kind, g: q });
    };
  const X90 = Math.PI / 2;
  // The shell: soft shoulders, a seam behind the front, a second one at the back plate
  const seam = (z) => [
    [z - 0.9, 0],
    [z - 0.7, 0.35],
    [z - 0.7, 1.5],
    [z + 0.7, 1.5],
    [z + 0.7, 0.35],
    [z + 0.9, 0],
  ];
  add(
    "shell",
    loft(BW, BH, 10, [...under(-55, -47, 8, 0, 8), ...seam(-34), ...seam(34), ...round(45, 55, 0, 10, 10)], {
      seg: 12,
    }),
    [0, BH / 2, 0],
  );
  // The left front: a face plate that steps forward, then the display's deep frame, then the glass at the bottom of it
  add("plate", loft(PLATE.w, PLATE.h, 5, [[53, 0], ...round(55.4, 57, 0, 1.6, 4)], { back: false }), [PLATE.x, PLATE.y, 0]);
  add(
    "frame",
    loft(
      SCREEN.w + 11,
      SCREEN.h + 10,
      4.6,
      [[56, 0], ...round(61.6, 63.4, 0, 1.8, 6), [63.4, 2.6], [62.8, 3.2], [57.4, 5]],
      { back: false, front: false, seg: 8 },
    ),
    [SCREEN.x, SCREEN.y, 0],
  );
  add(
    "lip",
    loft(
      SCREEN.w + 1.4,
      SCREEN.h + 1.4,
      1.6,
      [
        [57.4, 0],
        [58.3, 0],
        [58.3, 0.7],
        [57.4, 0.8],
      ],
      { back: false, front: false, seg: 5 },
    ),
    [SCREEN.x, SCREEN.y, 0],
  );
  add("screen", plane(SCREEN.w, SCREEN.h), [SCREEN.x, SCREEN.y, SCREEN.z]);
  // The readout: a tower of its own, further forward, lower and taller than the face plate
  add(
    "tower",
    loft(SIDE.w + 9.6, SIDE.h + 9.6, 5, [[50, 0], ...round(65.6, 67.8, 0, 2.2, 6), [67.8, 3.2], [67.4, 3.8], [65.6, 4.6]], {
      front: false,
      seg: 8,
    }),
    [SIDE.x, SIDE.y, 0],
  );
  add("screen2", plane(SIDE.w, SIDE.h), [SIDE.x, SIDE.y, SIDE.z]);
  add(
    "steel",
    loft(20, 1.5, 0.7, [[67.4, 0], ...round(67.8, 68.4, 0, 0.6, 3)], { back: false, seg: 4 }),
    [SIDE.x, SIDE.y - SIDE.h / 2 - 3, 0],
    [0, 0, 0],
    [1, 0.55, 1],
  );
  // One lamp for each engine, each in its own collar
  for (let i = 0; i < 4; i++) {
    const x = LAMPS.x + i * LAMPS.step,
      y = LAMPS.y;
    add(
      "steel",
      turned(
        [
          [3.75, 0.2],
          [3.75, 1.5],
          [4.1, 2.1],
          [4.7, 2.1],
          [5.1, 1.5],
          [5.1, -0.5],
        ],
        36,
      ),
      [x, y, 57],
      [X90, 0, 0],
      LAMPS.k,
    );
    if (cables !== "none") add("engine" + i, plane(4.6, 4.6), [x, y, 60.4], [0, 0, 0], LAMPS.k);
    add(
      "lamp" + i,
      turned(
        Array.from({ length: 13 }, (_, k) => {
          const t = ((k / 12) * Math.PI) / 2;
          return [3.8 * Math.sin(t) + 0.001, 2.6 * Math.cos(t) + 0.5];
        }),
        36,
      ),
      [x, y, 57],
      [X90, 0, 0],
      LAMPS.k,
    );
  }
  // Cooling slots under the display, with light behind them
  for (let i = 0; i < VENTS.n; i++) {
    const y = VENTS.y - i * 4.1,
      w = VENTS.w;
    add(
      "frame",
      loft(
        w + 2.2,
        2.6,
        1.25,
        [
          [56.6, 0],
          [57.5, 0],
          [57.9, 0.35],
          [57.6, 0.62],
          [56.6, 0.7],
        ],
        { back: false, front: false, seg: 5 },
      ),
      [VENTS.x, y, 0],
    );
    add("glow", plane(w + 0.6, 1), [VENTS.x, y, 57.15]);
  }
  // The top: a plate standing in a lit channel, three buttons in collars
  const T = [Math.PI * -0.5, 0, 0],
    top = BH;
  add(
    "plate",
    loft(
      TOP.w,
      78,
      5,
      [
        [-1, 0],
        [0.7, 0],
        [1.3, 0.6],
        [1.3, 1.6],
        [0.8, 1.9],
        [-0.2, 2],
      ],
      { back: false, front: false, seg: 6 },
    ),
    [0, top, 4],
    T,
  );
  add(
    "glow",
    loft(
      TOP.w - 3.6,
      74.4,
      3.6,
      [
        [0.35, 0],
        [0.35, 1.5],
      ],
      { back: false, front: false, seg: 6 },
    ),
    [0, top, 4],
    T,
  );
  add(
    "plate",
    loft(
      TOP.w - 6.4,
      71.6,
      2.6,
      [
        [-0.2, 0],
        [0.9, 0],
        [1.5, 0.7],
      ],
      { back: false, seg: 6 },
    ),
    [0, top, 4],
    T,
  );
  // In a row at the front, so no button stands in front of a plug.
  TOP.buttons.forEach((x, i) => {
    const at = [x, top + 1.4, 25];
    add(
      "frame",
      turned(
        [
          [6.1, 0],
          [6.1, 1.5],
          [6.6, 2.1],
          [7.4, 2.1],
          [8, 1.4],
          [8, -0.4],
        ],
        44,
      ),
      at,
    );
    add(
      "button" + i,
      turned(
        [
          [0.001, 3.7],
          [2.6, 3.55],
          [4.4, 3.1],
          [5.5, 2.3],
          [5.95, 1.2],
          [6, 0],
        ],
        44,
      ),
      at,
    );
  });
  // Side vents and feet
  for (const s of [-1, 1])
    for (let i = 0; i < 9; i++)
      add(
        "dark",
        loft(
          2.1,
          30,
          1,
          [
            [0, 0],
            [0.12, 0],
          ],
          { back: false, seg: 4 },
        ),
        [s * (BW / 2 - 0.05), BH / 2 + 2, -26 + i * 6],
        [0, s * X90, 0],
      );
  for (const x of [-BW / 2 + 18.5, BW / 2 - 18.5]) for (const z of [-40, 40]) add("rubber", cyl(6.4, 7, 3.4, 32), [x, -1.5, z]);
  // The plugs: a hex collar, a threaded sleeve, a sprung elbow and a braided cable
  const plug = (at, turn = [0, 0, 0]) => {
    const q = new THREE.Group();
    q.position.set(...at);
    q.rotation.set(...turn);
    q.updateMatrix();
    const P = (kind, g) => {
      const c = g.index ? g.toNonIndexed() : g;
      c.applyMatrix4(q.matrix);
      parts.push({ kind, g: c });
    };
    P(
      "frame",
      lathe(
        [
          [8.4, -0.4],
          [8.4, 0.5],
          [7.9, 1],
          [6, 1],
        ],
        40,
      ),
    );
    const nut = cyl(6.9, 6.9, 6.4, 6);
    nut.translate(0, 3.9, 0);
    P("teal", flat(nut));
    P(
      "teal",
      lathe(
        [
          [6.3, 7.1],
          [6.1, 7.7],
          [5, 7.9],
        ],
        6,
      ),
    );
    const sleeve = [[4.9, 7.4]];
    for (let k = 0; k < 7; k++)
      sleeve.push([4.9, 8 + k * 1.3], [4.45, 8.35 + k * 1.3], [4.45, 8.75 + k * 1.3], [4.9, 9.1 + k * 1.3]);
    sleeve.push([4.9, 17.4], [4.4, 18], [3.4, 18.2]);
    // The page bends the springs itself, so they are a part of their own there and only the foot stays with the box.
    P(cables === "none" ? "spring" : "steel", lathe(sleeve, 32));
    if (cables === "none") P("steel", lathe(sleeve.slice(0, 4), 32));
  };
  layout.plugs.forEach((x, i) => {
    plug([x, BH - 0.6, -44.5]);
    if (cables === "none") return;
    // The agent's block hangs over its plug, with a socket of its own under it. The cable joins the two with some slack.
    const [ax, ay, az] = AGENT.at[i],
      base = ay - AGENT.size / 2,
      from = V3(x, BH + 16, -44.5),
      to = V3(ax, base - 15, az),
      sway = [-9, 13, -13, 9][i];
    plug([ax, base + 0.6, az], [Math.PI, 0, 0]);
    add(
      "block",
      loft(AGENT.size, AGENT.size, 9.5, [...under(-AGENT.depth, -AGENT.depth + 3, 3, 0, 6), ...round(-3, 0, 0, 3, 6)], { seg: 12 }),
      [ax, ay, az + AGENT.depth / 2],
    );
    add("agent" + i, plane(AGENT.size * 0.62, AGENT.size * 0.62), [ax, ay, az + AGENT.depth / 2 + 0.12]);
    const c = new THREE.CubicBezierCurve3(from, V3(x + sway, from.y + 24, from.z), V3(ax + sway * -0.6, to.y - 24, az), to);
    parts.push({ kind: "cable", g: new THREE.TubeGeometry(c, 90, 3.1, 18).toNonIndexed() });
  });
  return parts;
}

// ---- what the two displays print. `bare` and `blank` leave them empty for the page's own controls
const INK = "#04201f";
const pill = (c, x, y, w, h, r, fill) => {
  c.fillStyle = fill;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
};
export function drawMain(c, W, H, { bare = false }) {
  const g = c.createLinearGradient(0, 0, W * 0.35, H);
  g.addColorStop(0, "#f1fffd");
  g.addColorStop(1, "#aee9e4");
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  if (bare) return;
  // The mark, and beside it the three results of a search
  const k = (H * 0.72) / LOGO.height;
  c.save();
  c.translate(W * 0.06, H * 0.14);
  c.scale(k, k);
  c.fillStyle = "#ffffff";
  c.fill(new Path2D(LOGO.screen));
  c.fillStyle = INK;
  c.fill(new Path2D(LOGO.handle));
  c.fill(new Path2D(LOGO.body), "evenodd");
  c.restore();
  const x = W * 0.42,
    key = H * 0.225;
  for (let i = 0; i < 3; i++) {
    const y = H * 0.13 + i * H * 0.265;
    pill(c, x, y, key, key, key * 0.28, "#ff7d42");
    c.fillStyle = "#1f0b01";
    c.font = `${key * 0.78}px Manrope`;
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    c.fillText(String(i + 1), x + key / 2, y + key * 0.78);
    pill(c, x + key * 1.28, y + key * 0.08, W * [0.4, 0.33, 0.37][i], key * 0.38, key, INK);
    pill(c, x + key * 1.28, y + key * 0.6, W * [0.26, 0.29, 0.2][i], key * 0.32, key, "#0d6f7455");
  }
}
export function drawSide(c, W, H, { blank = false }) {
  c.fillStyle = "#041011";
  c.fillRect(0, 0, W, H);
  if (blank) return;
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  c.fillStyle = "#e4fdff";
  c.font = `${W * 0.78}px Manrope`;
  c.fillText("3", W / 2, H * 0.36);
  c.font = `${W * 0.21}px Manrope`;
  c.fillText("results", W / 2, H * 0.5);
  const r = W * 0.27,
    y = H * 0.77;
  c.fillStyle = "#6fe6f0";
  c.beginPath();
  c.arc(W / 2, y, r, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "#041011";
  c.lineWidth = r * 0.27;
  c.lineCap = c.lineJoin = "round";
  c.beginPath();
  c.moveTo(W / 2 - r * 0.42, y + r * 0.04);
  c.lineTo(W / 2 - r * 0.1, y + r * 0.36);
  c.lineTo(W / 2 + r * 0.46, y - r * 0.3);
  c.stroke();
}
