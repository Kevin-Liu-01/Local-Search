// The Local Search box as a real object: a stepped front, a display sunk in a deep frame, a readout tower, lamps in collars,
// a top plate with a lit channel, and four plugs. The film uses the same model.
// Units: 147 wide, 72 high, 110 deep. x right, y up, z to the front. The origin is the middle of the base.
import * as THREE from "three";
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
// Where the parts sit. WIDE is the machine as it is; TALL is the same parts stacked for a phone.
export const WIDE = {
  body: [147, 72],
  plate: { x: -17.2, y: 36.2, w: 108, h: 66 },
  screen: { x: -17.5, y: 48, w: 96, h: 34, z: 57.6 },
  side: { x: 52.5, y: 34.5, w: 27.4, h: 63.4, z: 65.9 },
  lamps: { x: -58.6, y: 19.2, step: 10.4, k: 1 },
  vents: { x: 6.6, y: 20.4, w: 50, n: 4 },
  screws: [
    [-67.4, 6.6],
    [33, 6.6],
  ],
  top: { x: 0, w: 120, buttons: 44.5 },
  plugs: [-51, -17, 17, 51],
};
export const TALL = {
  body: [90, 130],
  plate: { x: 0, y: 83, w: 86, h: 90 },
  screen: { x: 0, y: 92.5, w: 78, h: 62, z: 57.6 },
  side: { x: 0, y: 18.5, w: 78, h: 25.4, z: 65.9 },
  lamps: { x: -33, y: 47.4, step: 12.4, k: 1.16 },
  vents: { x: 27.5, y: 51.6, w: 20, n: 3 },
  screws: [],
  top: { x: 0, w: 74, buttons: 26 },
  plugs: [-33, -11, 11, 33],
};

// cables: 'long' runs them away behind the box, 'none' leaves the four sockets open for the page to fill
export function box({ cables = "long", layout = WIDE } = {}) {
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
  for (const [x, y] of layout.screws) {
    add(
      "steel",
      turned(
        [
          [0.01, 0.9],
          [1.2, 0.9],
          [1.7, 0.4],
          [1.7, -0.4],
        ],
        20,
      ),
      [x, y, 57],
      [X90, 0, 0],
    );
    add("dark", new THREE.BoxGeometry(2.4, 0.3, 0.5), [x, y, 57.8], [0, 0, 0.6]);
  }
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
  [0, 1, 2].forEach((i) => {
    const at = [TOP.buttons, top + 1.4, -14 + i * 18];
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
  const plug = (at, turn, bend, far) => {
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
    P("steel", lathe(sleeve, 32));
    if (cables === "none") return;
    const c = new THREE.CatmullRomCurve3(
        [V3(0, 17, 0), V3(0, 22, 0), ...bend.map((b) => V3(...b))],
        false,
        "centripetal",
      ),
      N = Math.round(c.getLength() / 1.1);
    const relief = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c.getSpacedPoints(80).slice(0, far)), 40, 3.7, 14);
    P("steel", relief);
    const tube = new THREE.TubeGeometry(c, Math.min(N, 260), 2.75, 14);
    P("cable", tube);
  };
  layout.plugs.forEach((x, i) =>
    plug(
      [x, BH - 0.6, -44.5],
      [0, 0, 0],
      [
        [x * 0.04, 27, -3],
        [2 + i, 30, -14],
        [6 + x * 0.05, 24, -40],
        [10 + x * 0.1, -30, -62],
        [16 + x * 0.12, -72, -92],
        [30 + x * 0.2, -73.6, -150],
      ],
      9,
    ),
  );
  return parts;
}

// ---- what the two displays print. s: { t, boot 0..1, job, typed 0..1, busy, found 0..3, time }
export const LOGO =
  "M4 1h54l-2 7 7 5-4 9 4 7-7 14H5l2-7-6-5 4-9-4-7L4 1Zm7 33h6l11-24h-6L11 34Zm19-24h6v19h4v5H30V10Zm13 0h14v6h-8v3h8v15H43v-6h8v-3h-8V10Z";
const INK = "#0f1616",
  cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)),
  sm = (x) => {
    x = cl(x);
    return x * x * (3 - 2 * x);
  };
const FACE = '"Helvetica Neue", Helvetica, Arial, sans-serif';
export function drawMain(c, W, H, s) {
  const { boot = 1, job = "", typed = 1, t = 0, busy = 0, clear = [0, 0], bare = false } = s;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 1;
  c.fillStyle = "#04100f";
  c.fillRect(0, 0, W, H);
  if (boot <= 0) return;
  const a = sm(boot / 0.35),
    h = Math.max(H * 0.012, H * sm((boot - 0.2) / 0.4));
  c.save();
  c.beginPath();
  c.rect((W / 2) * (1 - a), H / 2 - h / 2, W * a, h);
  c.clip();
  const g = c.createLinearGradient(0, 0, W * 0.35, H);
  g.addColorStop(0, "#e2fdfa");
  g.addColorStop(1, "#aee9e4");
  c.fillStyle = g;
  c.fillRect(0, 0, W, H); // the tube warms up from a line
  c.fillStyle = "rgba(12,96,98,.055)";
  for (let y = 0; y < H; y += H / 46) c.fillRect(0, y, W, H / 120);
  const jobW = job ? 1 : 0,
    k = sm((boot - 0.45) / 0.55),
    Lh = H * (job ? 0.5 : 0.8 - clear[1] * 0.75),
    z = Lh / 44,
    lw = 64 * z * 1.28,
    x0 = job ? W * 0.045 : (W * (1 + clear[0]) - lw) / 2,
    y0 = job ? H * 0.09 : (H * (1 + clear[1]) - 44 * z) / 2;
  if (k > 0 && !bare) {
    c.save();
    c.beginPath();
    c.rect(0, 0, x0 + lw * k + 4, H);
    c.clip();
    c.translate(x0, y0);
    c.scale(z * 1.28, z);
    c.fillStyle = INK;
    c.fill(new Path2D(LOGO), "evenodd");
    c.restore();
  }
  if (jobW) {
    const n = Math.floor(cl(typed) * job.length + 1e-6),
      tx = x0 + lw + W * 0.045;
    c.fillStyle = INK;
    c.textBaseline = "alphabetic";
    c.textAlign = "left";
    const words = job.split(" "),
      lines = [""];
    let fs = H * 0.235;
    c.font = `700 ${fs}px ${FACE}`;
    for (const w of words) {
      const q = lines.at(-1) ? lines.at(-1) + " " + w : w;
      if (lines.at(-1) && c.measureText(q).width > W * 0.9 - tx) lines.push(w);
      else lines[lines.length - 1] = q;
    }
    let left = n;
    lines.slice(0, 2).forEach((q, i) => {
      const cut = q.slice(0, Math.max(0, left)),
        y = H * (lines.length > 1 ? 0.29 + i * 0.255 : 0.42);
      c.fillText(cut, tx, y);
      if (left >= 0 && left < q.length + 1 && n < job.length)
        c.fillRect(tx + c.measureText(cut).width + 6, y - fs * 0.76, H * 0.09, fs * 0.84);
      left -= q.length + 1;
    });
    // a row of pages runs under the head of the machine; the one it is reading stands out
    const y1 = H * 0.635,
      ph = H * 0.27,
      pw = ph * 0.86,
      step = pw * 1.22,
      off = (t * 2.6 * busy) % 1,
      head = W * 0.5;
    c.save();
    c.beginPath();
    c.rect(W * 0.045, H * 0.6, W * 0.91, H * 0.36);
    c.clip();
    for (let i = -1; i < Math.ceil(W / step) + 1; i++) {
      const x = W * 0.045 + (i + (busy ? off : 0)) * step,
        near = Math.abs(x + pw / 2 - head) < step * 0.5;
      c.fillStyle = near && busy ? "#0d8186" : "rgba(15,22,22,.86)";
      c.beginPath();
      c.roundRect(x, y1, pw, ph, ph * 0.09);
      c.fill();
      c.fillStyle = near && busy ? "#d8fffb" : "#a9dfdb";
      const q = i - Math.floor(t * 2.6 * busy);
      for (let r = 0; r < 3; r++)
        c.fillRect(
          x + pw * 0.16,
          y1 + ph * (0.2 + r * 0.23),
          pw * (0.68 - 0.24 * Math.abs(Math.sin(q * 2.3 + r * 1.9))),
          ph * 0.1,
        );
    }
    c.restore();
  }
  const f = 1 - sm((boot - 0.25) / 0.45);
  if (f > 0) {
    c.fillStyle = `rgba(255,255,255,${0.85 * f})`;
    c.fillRect(0, 0, W, H);
  }
  c.restore();
  const v = c.createLinearGradient(0, 0, 0, H * 0.2);
  v.addColorStop(0, `rgba(0,30,32,${bare ? 0.1 : 0.4})`);
  v.addColorStop(1, "rgba(0,30,32,0)");
  c.fillStyle = v;
  c.fillRect(0, 0, W, H * 0.2);
}
export function drawSide(c, W, H, s) {
  const { boot = 1, found = 3, time = 0.73, word = null, t = 0, busy = 0, blank = false } = s;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 1;
  c.fillStyle = "#041011";
  c.fillRect(0, 0, W, H);
  if (boot <= 0 || blank) return;
  const a = sm((boot - 0.3) / 0.5);
  c.globalAlpha = a;
  c.strokeStyle = "rgba(92,194,224,.16)";
  c.lineWidth = W / 160;
  for (let i = 1; i < 6; i++) {
    c.beginPath();
    c.moveTo((W * i) / 6, 0);
    c.lineTo((W * i) / 6, H);
    c.stroke();
  }
  for (let i = 1; i < 14; i++) {
    c.beginPath();
    c.moveTo(0, (H * i) / 14);
    c.lineTo(W, (H * i) / 14);
    c.stroke();
  }
  const say = (q, y, px, w) => {
    c.font = `${w} ${px}px ${FACE}`;
    const f = Math.min(1, (W * 0.86) / c.measureText(q).width);
    c.font = `${w} ${px * f}px ${FACE}`;
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    c.fillStyle = "#e4fdff";
    c.shadowColor = "#5cc2e0";
    c.shadowBlur = W * 0.03;
    c.fillText(q, W / 2, y);
    c.shadowBlur = 0;
  };
  say(`${time.toFixed(2)}s`, H * 0.17, H * 0.155, 900);
  const n = Math.floor(found + 1e-6);
  say(word ?? `${n} result${n === 1 ? "" : "s"}`, H * 0.285, H * 0.1, 800);
  for (let i = 0; i < 3; i++) {
    const u = cl(found - i),
      y = H * (0.355 + i * 0.205),
      z = H * 0.17,
      x = W * 0.09,
      on = sm(u * 1.6);
    c.globalAlpha = a * (0.16 + 0.84 * on);
    c.fillStyle = "#f0733c";
    c.beginPath();
    c.roundRect(x, y, z * 0.98, z, z * 0.22);
    c.fill();
    c.fillStyle = "#fff";
    c.font = `900 ${z * 0.94}px ${FACE}`;
    c.textAlign = "center";
    c.fillText(String(i + 1), x + z * 0.49, y + z * 0.84);
    const bx = x + z * 1.16,
      bw = W * 0.92 - bx;
    c.fillStyle = "rgba(92,194,224,.28)";
    c.beginPath();
    c.roundRect(bx, y + z * 0.16, bw, z * 0.26, z * 0.13);
    c.fill();
    c.beginPath();
    c.roundRect(bx, y + z * 0.58, bw * 0.7, z * 0.26, z * 0.13);
    c.fill();
    if (on > 0) {
      c.fillStyle = "#6fe0f5";
      c.beginPath();
      c.roundRect(bx, y + z * 0.16, Math.max(z * 0.26, bw * on), z * 0.26, z * 0.13);
      c.fill();
      c.beginPath();
      c.roundRect(bx, y + z * 0.58, Math.max(z * 0.26, bw * 0.7 * on), z * 0.26, z * 0.13);
      c.fill();
    }
  }
  if (busy) {
    c.globalAlpha = a * 0.35;
    const y = ((t * 0.9) % 1) * H,
      g = c.createLinearGradient(0, y - H * 0.16, 0, y);
    g.addColorStop(0, "rgba(111,224,245,0)");
    g.addColorStop(1, "rgba(111,224,245,.75)");
    c.fillStyle = g;
    c.fillRect(0, y - H * 0.16, W, H * 0.16);
  }
  c.globalAlpha = 1;
}
