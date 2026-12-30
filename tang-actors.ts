// Cabinet-scale character rigs for the counter close-up. Metres, +Y up, +Z out of the shop.
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TangFilmVariant } from "./tang-variants.ts";

type ActorKind = "tang" | "tang_elder" | "zhou" | "market" | "xiaoman";

type Parent = T.Object3D;
type Pt = [number, number, number];
type Paint = T.MeshStandardMaterial;
const V = T.Vector3,
  tau = Math.PI * 2,
  up = new V(0, 1, 0),
  { sin, cos, sqrt } = Math;
const mix = T.MathUtils.lerp;
const ease = (a: number, b: number, t: number) => T.MathUtils.smootherstep(t, a, b);
const paint = (color: number, roughness = 0.84, metalness = 0) =>
  new T.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    envMapIntensity: metalness > 0.2 ? 0.85 : 0.42,
  });
function group(parent: Parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}
// All fixed details on each articulated part are batched in local space.
function weld(parent: Parent) {
  const buckets = new Map<Paint, T.Mesh[]>();
  for (const m of parent.children)
    if (m instanceof T.Mesh) {
      if (!buckets.has(m.material)) buckets.set(m.material, []);
      buckets.get(m.material)!.push(m);
    }
  for (const [mat, items] of buckets) {
    if (items.length < 2) continue;
    const meshes = items.map((m) => {
      m.updateMatrix();
      const geo: T.BufferGeometry = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
      geo.deleteAttribute("uv");
      geo.applyMatrix4(m.matrix);
      parent.remove(m);
      return geo;
    });
    const merged = mergeGeometries(meshes);
    if (merged) form(parent, merged, mat);
  }
}
function form(parent: Parent, geo: T.BufferGeometry, mat: Paint, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
function oval(p: Parent, m: Paint, x: number, y: number, z: number, a: number, b: number, c: number, s = 16) {
  return form(p, new T.SphereGeometry(1, s, Math.max(7, Math.floor(s * 0.67))).scale(a, b, c), m, x, y, z);
}
function block(
  p: Parent,
  m: Paint,
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  c: number,
  d = 0.004,
) {
  return form(p, new RoundedBoxGeometry(a, b, c, 1, d), m, x, y, z);
}
function cord(p: Parent, m: Paint, r: number, arr: Pt[], n = 10, radial = 6) {
  return form(
    p,
    new T.TubeGeometry(new T.CatmullRomCurve3(arr.map((v) => new V(...v))), n, r, radial, false),
    m,
  );
}
function surface(
  parent: Parent,
  mat: Paint,
  cols: number,
  rows: number,
  point: (u: number, v: number) => Pt,
  flip = false,
) {
  const vertices: number[] = [],
    idx: number[] = [];
  for (let i = 0; i <= rows; i++)
    for (let j = 0; j <= cols; j++) {
      vertices.push(...point(j / cols, i / rows));
      if (i < rows && j < cols) {
        const a = i * (cols + 1) + j,
          b = a + cols + 1;
        if (flip) idx.push(a, b, a + 1, b, b + 1, a + 1);
        else idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return form(parent, g, mat);
}
// Profiles are bottom-to-top (height, half width, half depth, optional Z shift).
function lathe(p: Parent, m: Paint, rings: [number, number, number, number?][], fold = 0, steps = 24) {
  return surface(p, m, steps, rings.length - 1, (u, v) => {
    const [y, rx, rz, z = 0] = rings[Math.round(v * (rings.length - 1))],
      a = u * tau;
    const w = 1 + fold * (sin(8 * a + v * 1.5) * 0.75 + cos(5 * a - v * 2) * 0.4);
    return [rx * sin(a) * w, y, z + rz * cos(a) * w];
  });
}

function face(parent: Parent, kind: ActorKind, skin: Paint) {
  const zhou = kind === "zhou";
  const elder = kind === "tang_elder";
  const isMarket = kind === "market";
  const isXiaoMan = kind === "xiaoman";
  const head = group(parent),
    hair = paint(zhou ? 0x303139 : isMarket ? 0x3f2a24 : 0x321f21, 0.56),
    shine = paint(zhou ? 0x626266 : isXiaoMan ? 0x4b312d : 0x522e22, 0.49);
  const gray = paint(zhou || elder ? 0x959398 : 0x6c3926, 0.57);
  const ink = paint(zhou ? 0x302326 : 0x321e1c, 0.52),
    iris = paint(0x38201a, 0.29);
  const eyeshine = paint(0xfffbed, 0.29);
  eyeshine.emissive.setHex(0x665342);
  const lip = paint(zhou ? 0x884533 : 0x9b4034),
    ear = paint(zhou ? 0xbe7351 : 0xe49879);
  const rx = zhou ? 0.218 : 0.216,
    ry = zhou ? 0.249 : 0.239,
    rz = zhou ? 0.204 : 0.201;
  const faceMat = skin.clone();
  faceMat.vertexColors = true;
  faceMat.color.setHex(0xffffff);
  faceMat.roughness = 0.86;
  faceMat.envMapIntensity = 0.34;
  faceMat.emissive.setHex(zhou ? 0x26140d : 0x2e150e);
  faceMat.emissiveIntensity = 0.14;
  const geo = new T.SphereGeometry(1, 56, 40),
    pos = geo.getAttribute("position");
  const colors: number[] = [],
    base = skin.color,
    blush = new T.Color(zhou ? 0xd57954 : 0xf48570);
  function warp(x: number, y: number, z: number) {
    const broad =
      1 +
      (zhou ? 0.019 : 0.042) * Math.exp(-((y + 0.35) ** 2) * 12) -
      (zhou ? 0.16 : 0.21) * Math.pow(Math.max(-y, 0), 2);
    const cheek = Math.exp(-(((Math.abs(x) - 0.49) / 0.33) ** 2 + ((y + 0.24) / 0.22) ** 2));
    const sockets = Math.exp(-(((Math.abs(x) - 0.39) / 0.26) ** 2 + ((y - 0.01) / 0.17) ** 2));
    const bridge = Math.exp(-((x / 0.133) ** 2 + ((y + 0.1) / 0.26) ** 2));
    const tip = Math.exp(-((x / 0.15) ** 2 + ((y + 0.221) / 0.111) ** 2));
    const mouth = Math.exp(-((x / 0.37) ** 2 + ((y + 0.44) / 0.21) ** 2));
    const f = Math.max(z, 0);
    return [
      rx * x * broad,
      ry * y,
      rz * z +
        f *
          (cheek * 0.013 -
            sockets * 0.007 +
            bridge * (zhou ? 0.024 : 0.012) +
            tip * (zhou ? 0.031 : 0.021) +
            mouth * 0.014),
      cheek * f,
    ] as const;
  }
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z, c] = warp(pos.getX(i), pos.getY(i), pos.getZ(i));
    pos.setXYZ(i, x, y, z);
    const tone = base
      .clone()
      .lerp(blush, c * (zhou ? 0.57 : 0.67))
      .multiplyScalar(0.96 + (0.04 * y) / ry);
    colors.push(tone.r, tone.g, tone.b);
  }
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  form(head, geo, faceMat);
  const surf = (x: number, y: number) =>
    warp(x / rx, y / ry, sqrt(Math.max(0, 1 - (x / rx) ** 2 - (y / ry) ** 2)))[2];
  const line = (mat: Paint, r: number, xy: [number, number][], out = 0.003) =>
    cord(
      head,
      mat,
      r,
      xy.map(([x, y]) => [x, y, surf(x, y) + out]),
    );
  const eyes: T.Group[] = [];
  for (const s of [-1, 1]) {
    oval(head, skin, s * 0.203, -0.041, 0.003, 0.047, 0.058, 0.037, 20).rotation.z = -s * 0.23;
    oval(head, ear, s * 0.223, -0.039, 0.028, 0.021, 0.036, 0.012);
    cord(
      head,
      skin,
      0.005,
      [
        [s * 0.224, -0.063, 0.036],
        [s * 0.217, -0.043, 0.041],
        [s * 0.232, -0.026, 0.033],
      ],
      6,
    );
    if (!zhou) oval(head, paint(0xeac56e, 0.34, 0.52), s * 0.22, -0.083, 0.029, 0.01, 0.011, 0.01);
    const x = s * 0.083,
      ey = zhou ? -0.007 : -0.003;
    const e = group(head, x, ey, surf(x, ey) + 0.001);
    e.rotation.y = s * 0.365;
    eyes.push(e);
    oval(e, iris, 0, 0, 0, zhou ? 0.016 : 0.018, zhou ? 0.022 : 0.027, 0.01, 18);
    oval(e, eyeshine, -0.004, 0.009, 0.0086, 0.0048, 0.005, 0.0028, 10);
    oval(e, eyeshine, 0.006, -0.009, 0.008, 0.002, 0.002, 0.0019, 8);
    cord(
      e,
      ink,
      0.0038,
      [
        [-s * 0.021, 0.009, -0.002],
        [0, zhou ? 0.019 : 0.024, 0.002],
        [s * 0.017, 0.014, 0.001],
        [s * 0.025, 0.017, -0.003],
      ],
      7,
    );
    if (!zhou) {
      line(
        ear,
        0.0025,
        [
          [s * 0.064, -0.037],
          [s * 0.082, -0.043],
          [s * 0.097, -0.036],
        ],
        0.002,
      );
      for (let k = 0; k < 3; k++) {
        const a = s * (0.092 + 0.013 * k),
          b = -0.055 + 0.005 * (k % 2);
        oval(head, ear, a, b, surf(a, b) + 0.002, 0.0025, 0.0025, 0.0025, 7);
      }
    }
    const h = zhou ? 0.042 : 0.051;
    line(
      hair,
      zhou ? 0.01 : 0.006,
      [
        [s * 0.046, h - 0.001],
        [s * 0.075, h + 0.012],
        [s * 0.101, h + 0.012],
        [s * 0.124, h - 0.002],
      ],
      0.002,
    );
    if (zhou) {
      line(
        ear,
        0.0022,
        [
          [s * 0.11, -0.027],
          [s * 0.13, -0.034],
          [s * 0.144, -0.029],
        ],
        0.002,
      );
      line(
        ear,
        0.0021,
        [
          [s * 0.127, -0.012],
          [s * 0.148, -0.008],
        ],
        0.002,
      );
      line(
        ear,
        0.0028,
        [
          [s * 0.058, -0.069],
          [s * 0.082, -0.088],
          [s * 0.085, -0.11],
        ],
        0.002,
      );
    }
    line(
      ear,
      0.003,
      [
        [s * 0.01, -0.065],
        [s * 0.018, -0.064],
        [s * 0.021, -0.062],
      ],
      0.002,
    );
  }
  line(
    lip,
    0.0056,
    [
      [-0.062, -0.092],
      [-0.048, -0.101],
      [-0.017, -0.109],
      [0.019, -0.109],
      [0.048, -0.101],
      [0.062, -0.088],
    ],
    0.0025,
  );
  if (!zhou)
    line(
      paint(0xd46555),
      0.004,
      [
        [-0.033, -0.111],
        [0, -0.118],
        [0.031, -0.111],
      ],
      0.002,
    );
  if (zhou) {
    const beard = paint(0xa37359);
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4,
        x = 0.09 * sin(a),
        y = -0.122 - 0.032 * cos(a) - (0.025 * (i % 4)) / 3;
      if (y < -0.122 + (0.027 * Math.abs(x)) / 0.09)
        oval(head, beard, x, y, surf(x, y) + 0.001, 0.0018, 0.0024, 0.0016, 7);
    }
  }
  // Hair follows the skull with a shaped hairline, then individual swept locks.
  const cap = (u: number, v: number): Pt => {
    const a = tau * u,
      angle = (0.958 + 0.64 * (1 - cos(a)) + 0.056 * sin(3 * a)) * v;
    return [
      (0.232 + 0.009 * v - 0.022 * ease(0.91, 1, v)) * sin(a) * sin(angle),
      0.263 * cos(angle) + 0.005,
      (0.226 - 0.024 * ease(0.91, 1, v)) * cos(a) * sin(angle) - 0.009,
    ];
  };
  surface(head, hair, 48, 20, cap, true);
  for (let i = 0; i < 30; i++) {
    const u = i / 30;
    const a = [0.12, 0.36, 0.61, 0.78, 0.88].map((v) => cap(u + (1 - v) * 0.078, v));
    cord(head, i % 5 === 0 ? shine : hair, 0.0027, a, 9, 5);
  }
  for (const s of [-1, 1]) {
    const tuft = oval(head, zhou ? shine : hair, s * 0.195, 0.068, 0.068, 0.037, 0.109, 0.063, 18);
    tuft.rotation.x = 0.34;
    for (let i = 0; i < 4; i++) {
      const a = i * 0.009;
      cord(
        head,
        zhou ? (i % 2 === 0 ? gray : shine) : elder && i === 0 ? gray : hair,
        0.0055,
        [
          [s * (0.174 - a), 0.148, 0.111 + a],
          [s * (0.221 - a * 0.32), 0.078, 0.103 + a],
          [s * (0.216 - a * 0.6), -0.014 + 0.006 * i, 0.069 + a],
        ],
        9,
      );
    }
  }
  // Tapered temple wisps soften the transition from the crown to the ears.
  for (let k = 0; k < 5; k++) {
    const d = k * 0.014;
    const lock = oval(
      head,
      zhou ? (k === 2 ? gray : shine) : hair,
      -0.208,
      0.061 + d * 0.5,
      0.041 + d,
      0.022,
      0.067,
      0.033,
      16,
    );
    lock.rotation.x = 0.46;
    cord(
      head,
      zhou ? gray : shine,
      0.0028,
      [
        [-0.193, 0.134, 0.055 + d],
        [-0.226, 0.077, 0.055 + d * 0.97],
        [-0.224, 0.011 + d * 0.36, 0.029 + d * 0.93],
      ],
      12,
    );
  }
  const fringe = oval(head, hair, -0.047, 0.169, 0.109, 0.172, 0.079, 0.085, 28);
  fringe.rotation.z = 0.41;
  oval(head, hair, 0.139, 0.136, 0.098, 0.087, 0.064, 0.078, 24).rotation.z = -0.74;
  for (let i = 0; i < 9; i++) {
    const a = i / 8;
    cord(
      head,
      i % 3 === 0 ? shine : hair,
      0.0085,
      [
        [0.075, 0.194 + 0.04 * a, 0.132 - 0.036 * a],
        [-0.014, 0.144 + 0.093 * a, 0.196 - 0.077 * a],
        [-0.119, 0.112 + 0.075 * a, 0.167 - 0.066 * a],
        [-0.19, 0.079 + 0.05 * a, 0.103 - 0.054 * a],
      ],
      12,
    );
  }
  for (let i = 0; i < 5; i++) {
    const a = i * 0.011;
    cord(
      head,
      i === 1 ? shine : hair,
      0.0034,
      [
        [0.061, 0.224 + a * 0.36, 0.155 - a],
        [-0.029, 0.169 + a, 0.194 - a * 0.36],
        [-0.109, 0.123 + a, 0.175 - a * 0.12],
        [-0.177, 0.099 + a, 0.119 - a * 0.6],
      ],
      14,
    );
  }
  if (!zhou && !isXiaoMan) {
    oval(head, hair, 0, 0.136, -0.199, 0.14, 0.134, 0.13, 26);
    oval(head, paint(isMarket ? 0x5d8c78 : 0xc75c38), 0, 0.155, -0.215, 0.142, 0.052, 0.134, 20).rotation.x = 0.48;
    oval(head, hair, -0.019, 0.198, -0.223, 0.138, 0.098, 0.12, 22);
    for (let i = 0; i < 5; i++) {
      const a = 0.015 * i;
      cord(
        head,
        i % 2 === 0 ? hair : shine,
        0.01,
        [
          [0.066, 0.267 - a, -0.216],
          [-0.051, 0.285 - a, -0.237],
          [-0.135, 0.233 - a, -0.234],
          [-0.132, 0.181 - a, -0.217],
        ],
        10,
      );
    }
    const pin = paint(0xeab566, 0.29, 0.55);
    cord(
      head,
      pin,
      0.006,
      [
        [-0.175, 0.246, -0.235],
        [0.087, 0.14, -0.239],
      ],
      4,
    );
    oval(head, pin, -0.171, 0.245, -0.235, 0.017, 0.017, 0.017);
  } else if (isXiaoMan) {
    // Low tied ponytail with coral hairband for adult Xiao Man.
    oval(head, paint(0xd16d4b), 0, 0.095, -0.205, 0.055, 0.044, 0.045, 16);
    cord(
      head,
      hair,
      0.048,
      [
        [0, 0.09, -0.215],
        [0.01, -0.01, -0.258],
        [0.016, -0.13, -0.248],
      ],
      12,
      10,
    );
  }
  weld(head);
  for (const eye of eyes) weld(eye);
  return { head, eyes };
}

function uniform(parent: Parent, kind: ActorKind) {
  const zhou = kind === "zhou";
  const isTang = kind === "tang" || kind === "tang_elder";
  const isMarket = kind === "market";
  const isXiaoMan = kind === "xiaoman";
  const skin = paint(zhou ? 0xe2a178 : isMarket ? 0xf2b591 : 0xffc4a1, 0.68),
    shirt = paint(zhou ? 0x233d56 : isMarket ? 0xc46b45 : isXiaoMan ? 0x2b6872 : 0xfff2d4),
    dark = paint(zhou ? 0x182c40 : isMarket ? 0x5c4638 : isXiaoMan ? 0x223846 : 0x13534b);
  const chest = group(parent),
    gold = paint(0xdeaa54, 0.44, 0.36),
    piping = paint(zhou ? 0x658497 : isXiaoMan ? 0x74ceca : 0x46917b),
    stripe = paint(0xffc945),
    tape = paint(0xe8e6cd);
  const apron = paint(0x216c5c),
    collar = paint(zhou ? 0x314f6e : isMarket ? 0xf6e6cc : isXiaoMan ? 0xf2e4c9 : 0xe8d8b7);
  const { head, eyes } = face(chest, kind, skin);
  head.position.set(0, zhou ? 1.666 : 1.643, 0.046);
  lathe(
    chest,
    shirt,
    [
      [0.71, 0.18, 0.13],
      [0.74, 0.223, 0.15],
      [0.83, 0.22, 0.145],
      [0.96, 0.211, 0.139],
      [1.04, 0.219, 0.149],
      [1.24, 0.244, 0.17],
      [1.304, 0.239, 0.151],
      [1.344, 0.21, 0.119],
      [1.38, 0.119, 0.093],
      [1.387, 0.09, 0.08],
    ],
    0.019,
  );
  oval(chest, skin, 0, 1.411, 0.012, 0.091, 0.147, 0.087);
  for (const s of [-1, 1]) {
    block(chest, collar, s * 0.077, 1.354, 0.102, 0.11, 0.119, 0.041, 0.016).rotation.set(
      -0.5,
      s * 0.34,
      s * 0.48,
    );
    const leg = group(parent, s * 0.107, 0, (zhou ? -0.045 : 0.043) + s * 0.024);
    leg.rotation.y = (zhou ? Math.PI : 0) + s * 0.13;
    lathe(
      leg,
      dark,
      [
        [0.075, 0.084, 0.088],
        [0.117, 0.089, 0.091],
        [0.174, 0.087, 0.1],
        [0.336, 0.082, 0.096],
        [0.401, 0.098, 0.106, 0.015],
        [0.44, 0.098, 0.1],
        [0.698, 0.113, 0.134],
        [0.753, 0.107, 0.121],
        [0.79, 0.068, 0.078],
        [0.794, 0.002, 0.002],
      ],
      0.028,
      18,
    );
    block(leg, paint(0x412f28), 0, 0.078, 0.042, 0.177, 0.151, 0.306, 0.064);
    block(leg, paint(0x292427), 0, 0.028, 0.046, 0.181, 0.05, 0.313, 0.018);
    weld(leg);
  }
  if (isTang) {
    lathe(
      chest,
      apron,
      [
        [0.461, 0.265, 0.235, -0.029],
        [0.478, 0.265, 0.235, -0.029],
        [0.755, 0.241, 0.211, -0.029],
        [0.939, 0.217, 0.157],
        [0.974, 0.224, 0.158],
      ],
      0.026,
    );
    lathe(chest, dark, [
      [0.91, 0.225, 0.16],
      [0.926, 0.227, 0.164],
      [0.951, 0.227, 0.165],
      [0.963, 0.223, 0.163],
    ]);
    // Curved apron bib and doubled hems.
    surface(chest, apron, 16, 8, (u, v) => {
      const x = (u - 0.5) * mix(0.386, 0.296, v);
      return [x, 0.938 + 0.32 * v, 0.166 + 0.02 * v - 0.067 * (2 * u - 1) ** 2];
    });
    for (const s of [-1, 1]) {
      cord(
        chest,
        apron,
        0.022,
        [
          [s * 0.122, 1.233, 0.141],
          [s * 0.151, 1.319, 0.105],
          [s * 0.152, 1.349, 0.008],
          [s * 0.144, 1.299, -0.102],
        ],
        11,
        8,
      );
      oval(chest, gold, s * 0.12, 1.229, 0.146, 0.015, 0.015, 0.009);
      cord(
        chest,
        piping,
        0.002,
        [
          [s * 0.15, 1.245, 0.127],
          [s * 0.172, 1.08, 0.115],
          [s * 0.191, 0.952, 0.102],
        ],
        7,
      );
    }
    cord(
      chest,
      piping,
      0.003,
      [
        [-0.145, 1.246, 0.122],
        [0, 1.246, 0.188],
        [0.145, 1.246, 0.122],
      ],
      12,
    );
    block(chest, dark, 0, 0.785, 0.17, 0.21, 0.132, 0.015, 0.006);
    cord(
      chest,
      piping,
      0.004,
      [
        [-0.1, 0.846, 0.178],
        [0, 0.837, 0.184],
        [0.1, 0.846, 0.178],
      ],
      7,
    );
    oval(chest, tape, -0.044, 1.153, 0.184, 0.029, 0.026, 0.009);
    for (const s of [-1, 1])
      oval(chest, tape, -0.044 + s * 0.013, 1.18, 0.179, 0.008, 0.023, 0.009).rotation.z = -s * 0.19;
  } else if (isMarket) {
    // Cozy knitted cardigan buttons & cream inner blouse hem (zero reflective vest).
    block(chest, collar, 0, 1.07, 0.152, 0.082, 0.48, 0.028, 0.008);
    for (let i = 0; i < 4; i++) oval(chest, gold, 0.048, 0.94 + i * 0.095, 0.168, 0.011, 0.011, 0.006);
  } else if (isXiaoMan) {
    // Teal windbreaker zip + crossbody satchel strap carrying her father's old ferry pass tag.
    block(chest, piping, 0, 1.06, 0.161, 0.018, 0.48, 0.016, 0.004);
    cord(
      chest,
      paint(0x6c4c34),
      0.019,
      [
        [-0.218, 0.86, 0.072],
        [-0.11, 1.0, 0.148],
        [0.025, 1.19, 0.175],
        [0.164, 1.33, 0.084],
        [0.168, 1.34, 0],
        [0.164, 1.29, -0.1],
      ],
      16,
      8,
    );
    // Father's worn brass-rimmed monthly ferry pass hanging at chest level.
    block(chest, gold, 0.092, 1.12, 0.177, 0.078, 0.106, 0.009, 0.003);
    block(chest, paint(0xf9ecd2), 0.092, 1.12, 0.181, 0.064, 0.092, 0.006, 0.002);
    block(chest, paint(0xd16d4b), 0.092, 1.148, 0.185, 0.056, 0.022, 0.004, 0.001);
  } else {
    lathe(chest, dark, [
      [0.774, 0.242, 0.167],
      [0.793, 0.244, 0.17],
      [0.851, 0.233, 0.161],
      [0.86, 0.225, 0.153],
    ]);
    block(chest, gold, 0, 0.813, 0.155, 0.087, 0.049, 0.017);
    for (const s of [-1, 1]) {
      const pocket = group(chest, s * 0.121, 1.096, 0.139);
      pocket.rotation.y = s * 0.35;
      block(pocket, collar, 0, 0, 0, 0.148, 0.129, 0.021, 0.009);
      block(pocket, shirt, 0, 0.041, 0.016, 0.153, 0.045, 0.021, 0.007);
      oval(pocket, gold, 0, 0.041, 0.031, 0.009, 0.009, 0.005);
      cord(
        pocket,
        piping,
        0.002,
        [
          [-0.067, -0.008, 0.013],
          [-0.064, -0.053, 0.013],
          [0, -0.059, 0.013],
          [0.064, -0.053, 0.013],
          [0.068, -0.008, 0.013],
        ],
        8,
      );
      weld(pocket);
      block(chest, collar, s * 0.174, 1.337, 0.025, 0.152, 0.03, 0.096, 0.009).rotation.z = -s * 0.19;
    }
    lathe(chest, stripe, [
      [1.194, 0.248, 0.173],
      [1.251, 0.25, 0.175],
    ]);
    lathe(chest, tape, [
      [1.206, 0.249, 0.174],
      [1.235, 0.251, 0.176],
    ]);
    block(chest, dark, 0, 1.068, 0.163, 0.027, 0.47, 0.019, 0.007);
    for (let i = 0; i < 5; i++) oval(chest, gold, 0, 0.916 + i * 0.086, 0.176, 0.008, 0.008, 0.004);
    // Curved cross-body webbing.
    cord(
      chest,
      paint(0x63462f),
      0.025,
      [
        [-0.223, 0.851, 0.073],
        [-0.12, 0.99, 0.144],
        [0.027, 1.176, 0.178],
        [0.171, 1.336, 0.086],
        [0.178, 1.35, 0],
        [0.173, 1.3, -0.1],
      ],
      18,
      8,
    );
    block(chest, paint(0x402e27), -0.23, 0.761, 0.068, 0.116, 0.231, 0.214, 0.033);
    block(chest, paint(0x73553e), -0.247, 0.817, 0.079, 0.113, 0.106, 0.226, 0.025);
  }
  weld(chest);
  function arm(s: number) {
    const upper = group(parent),
      lower = group(parent),
      hand = group(parent);
    lathe(
      upper,
      shirt,
      [
        [0, 0.054, 0.054],
        [0.035, 0.087, 0.087],
        [0.12, 0.097, 0.097],
        [0.26, 0.101, 0.101],
        [0.52, 0.093, 0.095],
        [0.71, 0.087, 0.088],
        [0.79, 0.094, 0.094],
        [0.85, 0.086, 0.084],
        [1, 0.078, 0.078],
      ],
      0.024,
      20,
    );
    oval(upper, shirt, 0, 0.085, 0, 0.101, 0.236, 0.102);
    if (zhou) {
      lathe(upper, stripe, [
        [0.46, 0.098, 0.099],
        [0.63, 0.096, 0.097],
      ]);
      lathe(upper, tape, [
        [0.503, 0.099, 0.1],
        [0.585, 0.098, 0.099],
      ]);
      lathe(upper, collar, [
        [0.338, 0.099, 0.099],
        [0.351, 0.1, 0.1],
        [0.362, 0.099, 0.099],
      ]);
      lathe(upper, collar, [
        [0.716, 0.091, 0.091],
        [0.725, 0.094, 0.094],
        [0.744, 0.092, 0.092],
      ]);
    } else {
      lathe(
        upper,
        collar,
        [
          [0.749, 0.094, 0.092],
          [0.78, 0.103, 0.103],
          [0.87, 0.101, 0.101],
          [0.916, 0.096, 0.096],
          [0.96, 0.088, 0.088],
        ],
        0.017,
      );
    }
    const mat = zhou ? shirt : skin;
    oval(lower, mat, 0, 0.03, 0, 0.077, 0.218, 0.076);
    lathe(
      lower,
      mat,
      [
        [0, 0.078, 0.077],
        [0.19, 0.079, 0.076],
        [0.32, 0.075, 0.075],
        [0.66, 0.063, 0.062],
        [0.89, 0.053, 0.052],
        [0.97, 0.046, 0.046],
        [1.015, 0.035, 0.036],
        [1.034, 0.001, 0.001],
      ],
      zhou ? 0.029 : 0,
      18,
    );
    if (zhou)
      lathe(
        lower,
        collar,
        [
          [0.77, 0.068, 0.068],
          [0.83, 0.071, 0.071],
          [0.95, 0.068, 0.065],
          [0.992, 0.058, 0.057],
          [1.015, 0.045, 0.044],
          [1.015, 0.001, 0.001],
        ],
        0.028,
        18,
      );
    oval(hand, skin, 0, 0, 0, 0.056, 0.037, 0.069);
    oval(hand, skin, 0, 0, -0.043, 0.046, 0.044, 0.047);
    for (let j = 0; j < 4; j++) {
      const len = (j === 3 ? 0.033 : 0.044) - 0.002 * Math.abs(j - 1);
      oval(hand, skin, (j - 1.5) * 0.023, 0.005, 0.047 + len * 0.48, 0.0133, 0.016, len, 10).rotation.x = -0.15;
    }
    oval(hand, skin, -s * 0.047, 0.018, 0.011, 0.021, 0.021, 0.044, 12).rotation.y = -s * 0.45;
    weld(upper);
    weld(lower);
    weld(hand);
    function segment(part: T.Group, start: T.Vector3, end: T.Vector3) {
      const dir = end.clone().sub(start);
      part.position.copy(start);
      part.scale.y = dir.length();
      part.quaternion.setFromUnitVectors(up, dir.normalize());
    }
    return (target: T.Vector3, yaw: number, roll: number, pitch: number) => {
      const a = new V(s * 0.218, 1.28, 0).applyQuaternion(chest.quaternion).add(chest.position);
      const wrist = new V(0, 0, -0.046).applyEuler(new T.Euler(pitch, yaw, roll, "YXZ")).add(target);
      const delta = wrist.clone().sub(a),
        d = delta.length();
      delta.normalize();
      const bend = new V(s * 0.43, -1, -0.26).applyQuaternion(chest.quaternion);
      bend.addScaledVector(delta, -bend.dot(delta)).normalize();
      const elbow = a
        .clone()
        .lerp(wrist, 0.5)
        .addScaledVector(bend, sqrt(Math.max(0.006, 0.341 ** 2 - (d * 0.5) ** 2)));
      if (!zhou || s < 0) elbow.y = Math.max(elbow.y, zhou ? 1.108 : 1.021);
      segment(upper, a, elbow);
      segment(lower, elbow, wrist);
      hand.position.copy(target);
      hand.rotation.set(pitch, yaw, roll, "YXZ");
    };
  }
  return { chest, head, eyes, right: arm(-1), left: arm(1) };
}
function helmet(root: Parent) {
  const hat = group(root),
    yellow = paint(0xffb215, 0.34),
    high = paint(0xffc42c, 0.29),
    trim = paint(0x654524);
  form(hat, new T.SphereGeometry(0.187, 32, 14, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(1, 0.89, 1.12), yellow);
  oval(hat, high, 0, 0, 0.028, 0.205, 0.016, 0.249, 28);
  oval(hat, trim, 0, -0.012, 0, 0.153, 0.009, 0.186, 22);
  for (const s of [-1, 0, 1]) {
    const ridge: Pt[] = [];
    for (let i = 0; i <= 10; i++) {
      const a = (i * Math.PI) / 10;
      ridge.push([s * 0.058, 0.166 * sin(a) * (s ? 0.946 : 1), 0.207 * cos(a) * (s ? 0.94 : 1)]);
    }
    cord(hat, high, s ? 0.007 : 0.012, ridge, 18);
  }
  block(hat, trim, 0, 0.041, 0.201, 0.061, 0.035, 0.007, 0.003);
  weld(hat);
  return hat;
}
function marketBasket(root: Parent) {
  const basket = group(root),
    bamboo = paint(0xd29752, 0.84),
    rim = paint(0x8d5830, 0.78),
    greens = paint(0x5b9a52, 0.74),
    radish = paint(0xdf7b59, 0.68);
  lathe(
    basket,
    bamboo,
    [
      [-0.17, 0.095, 0.078],
      [-0.12, 0.132, 0.102],
      [-0.02, 0.165, 0.122],
      [0.04, 0.172, 0.128],
    ],
    0.022,
    20,
  );
  form(basket, new T.TorusGeometry(0.15, 0.014, 7, 24).scale(1.12, 1, 0.84), rim, 0, 0.04, 0).rotation.x =
    Math.PI / 2;
  cord(
    basket,
    rim,
    0.013,
    [
      [-0.145, 0.04, 0],
      [-0.125, 0.19, 0],
      [0, 0.23, 0],
      [0.125, 0.19, 0],
      [0.145, 0.04, 0],
    ],
    14,
    7,
  );
  oval(basket, greens, -0.05, 0.06, 0.01, 0.078, 0.066, 0.062, 14);
  oval(basket, greens, 0.03, 0.075, -0.02, 0.062, 0.058, 0.054, 12);
  oval(basket, radish, 0.065, 0.048, 0.04, 0.046, 0.044, 0.046, 12);
  weld(basket);
  return basket;
}
function packet(root: Parent) {
  const bag = group(root),
    kraft = paint(0xc88b49, 0.86),
    fold = paint(0xddaa6d),
    darker = paint(0xa26838),
    white = paint(0xffedcc),
    rose = paint(0xe58066),
    green = paint(0x355848);
  // The gusset draws inward as the top is pinched and folded.
  const depth = (y: number) => 0.079 - 0.067 * ease(0.18, 0.281, y);
  for (const s of [-1, 1]) {
    surface(
      bag,
      kraft,
      24,
      16,
      (u, v) => {
        const x = 0.128 * (2 * u - 1),
          y = 0.292 * v;
        const crease =
          (Math.exp(-((Math.abs(x) - 0.109) ** 2) / 0.00007) * 0.004 + Math.sin(17 * u + 0.59 * v) * 0.0013) *
          ease(0.2, 0.29, y);
        return [x, y, s * (depth(y) - crease)];
      },
      s < 0,
    );
    surface(
      bag,
      darker,
      8,
      16,
      (u, v) => {
        const y = 0.292 * v,
          tuck = 1 - Math.abs(u * 2 - 1);
        return [s * (0.128 - tuck * (0.013 + 0.038 * ease(0.16, 0.28, y))), y, depth(y) * (u * 2 - 1)];
      },
      s > 0,
    );
  }
  block(bag, kraft, 0, 0.004, 0, 0.255, 0.008, 0.156, 0.003);
  block(bag, fold, 0, 0.284, 0.011, 0.264, 0.045, 0.034, 0.006);
  block(bag, darker, 0, 0.261, 0.026, 0.257, 0.004, 0.005, 0.001);
  block(bag, fold, 0, 0.304, 0.003, 0.264, 0.008, 0.045, 0.004);
  for (const s of [-1, 1]) {
    cord(
      bag,
      darker,
      0.0024,
      [
        [s * 0.115, 0.019, 0],
        [s * 0.115, 0.162, 0],
        [s * 0.077, 0.284, 0],
      ],
      6,
      5,
    );
    cord(
      bag,
      fold,
      0.002,
      [
        [s * 0.13, 0.044, 0],
        [s * 0.129, 0.003, 0.071],
      ],
      3,
      4,
    );
  }
  form(bag, new T.TorusGeometry(0.082, 0.002, 6, 48), white, 0, 0.148, 0.081);
  oval(bag, white, 0, 0.136, 0.082, 0.047, 0.036, 0.003);
  for (const s of [-1, 1]) {
    oval(bag, white, s * 0.021, 0.177, 0.082, 0.013, 0.034, 0.003).rotation.z = -s * 0.24;
    oval(bag, rose, s * 0.021, 0.179, 0.085, 0.006, 0.023, 0.0018).rotation.z = -s * 0.24;
    oval(bag, green, s * 0.018, 0.135, 0.085, 0.004, 0.005, 0.002, 10);
    oval(bag, rose, s * 0.031, 0.127, 0.085, 0.007, 0.004, 0.002, 9);
  }
  oval(bag, rose, 0, 0.128, 0.086, 0.005, 0.004, 0.002, 8);
  for (let i = -3; i <= 3; i++) block(bag, white, i * 0.019, 0.04, 0.08, 0.009, 0.003, 0.002, 0.0005);
  weld(bag);
  return bag;
}

export function createTangActors(variant: TangFilmVariant = "nightshift") {
  const root = new T.Group();
  root.name = "阿棠早点 · 交班";
  const shop = group(root, -0.2, 0.065, variant === "shuttered" ? 2.16 : 2.28),
    street = group(root, 0.15, 0, 3.68);
  const tang = uniform(shop, variant === "xiaoman" ? "tang_elder" : "tang"),
    zhou = uniform(
      street,
      variant === "market" ? "market" : variant === "xiaoman" ? "xiaoman" : "zhou",
    ),
    hat = variant === "nightshift" ? helmet(street) : variant === "market" ? marketBasket(street) : null,
    bag = packet(root);
  if (variant === "shuttered") {
    street.visible = false;
    bag.visible = false;
  }
  const cloth =
    variant === "shuttered"
      ? block(root, paint(0xf4ead2, 0.9), -0.34, 1.07, 2.74, 0.16, 0.024, 0.12, 0.008)
      : null;
  const local = (parent: T.Group, pos: T.Vector3) => pos.clone().sub(parent.position);
  function update(t: number) {
    if (variant === "shuttered") {
      const breathA = sin(t * 2.1) * 0.007;
      const wipe = sin(t * 2.2) * ease(1.2, 2.0, t) * (1 - ease(9.4, 10.6, t));
      const lookUp = ease(9.8, 12.2, t);
      tang.chest.position.set(0.06 * wipe, breathA - 0.018 * (1 - lookUp), 0.01);
      tang.chest.rotation.y = -0.18 - 0.24 * lookUp + 0.08 * wipe;
      tang.head.rotation.set(
        0.16 - 0.28 * lookUp + 0.025 * sin(t * 1.1),
        -0.12 - 0.42 * lookUp,
        -0.04,
        "YXZ",
      );
      const open = 1 - 0.921 * [2.4, 6.9, 11.2].reduce((n, b) => n + Math.exp(-(((t - b) / 0.072) ** 2)), 0);
      tang.eyes.forEach((eye) => (eye.scale.y = open));
      const cx = -0.32 + 0.24 * wipe;
      const cz = 2.72 + 0.03 * cos(t * 4.4) * (1 - lookUp);
      if (cloth) cloth.position.set(cx, 1.068 + breathA * 0.25, cz);
      tang.right(local(shop, new V(cx - 0.04, 1.095 + breathA, cz - 0.03)), 0.12, 0.08, -0.15);
      tang.left(local(shop, new V(0.14, 1.08 + breathA, 2.72)), -0.16, -0.5, 0.04);
      return;
    }
    const reach = ease(6.1, 8.88, t),
      accept = ease(7.35, 8.91, t),
      release = ease(9.16, 10.68, t),
      take = ease(9.36, 11.58, t);
    const give = reach * (1 - release),
      receive = accept * (1 - take),
      lean = reach * (1 - take);
    const breathA = sin(t * 2.51) * 0.008,
      breathZ = sin(t * 2.26 + 0.7) * 0.008;
    const bow = (a: number, b: number) => sin(Math.PI * ease(a, b, t));
    tang.chest.position.set(0, breathA - 0.025 * give, 0.018 + 0.041 * give);
    tang.chest.rotation.y = -0.145 + 0.12 * give;
    zhou.chest.rotation.y = Math.PI + 0.365 - 0.1 * receive;
    zhou.chest.position.set(-0.023 * receive, breathZ - 0.027 * receive, -0.023 - 0.049 * receive);
    tang.head.rotation.set(
      0.045 + 0.135 * bow(5.56, 8.68) + 0.185 * bow(11.1, 12.5),
      -0.136 + 0.038 * reach + 0.045 * sin(t * 1.12),
      -0.035 + 0.046 * sin(t * 1.5),
      "YXZ",
    );
    zhou.head.rotation.set(
      0.018 + 0.11 * bow(7.45, 11.54) + 0.15 * bow(12.25, 13.38),
      0.256 + 0.045 * sin(t * 0.95) - 0.012 * receive,
      0.02 * sin(t * 1.46),
      "YXZ",
    );
    function blink(eyes: T.Group[], times: number[]) {
      const open = 1 - 0.921 * times.reduce((n, b) => n + Math.exp(-(((t - b) / 0.069) ** 2)), 0);
      eyes.forEach((eye) => (eye.scale.y = open));
    }
    blink(tang.eyes, [1.9, 5.73, 8.33, 11.81, 14.3]);
    blink(zhou.eyes, [0.84, 3.6, 7.85, 10.86, 12.83]);
    // One rigid packet moves between two IK targets. The folds never dip into the counter.
    bag.position.set(
      -0.159 + 0.102 * reach + 0.022 * take,
      1.086 + 0.077 * reach + 0.052 * lean - 0.064 * take + breathA * (1 - reach) + breathZ * take,
      2.613 + 0.352 * reach + 0.344 * take,
    );
    bag.rotation.y = -1.05 - 0.13 * reach + 0.28 * take;
    bag.rotation.x = 0.022 * sin(t * 2.3) + 0.045 * bow(9.35, 11.55);
    const grip = (x: number, y: number, z: number) =>
      new V(x, y, z).applyQuaternion(bag.quaternion).add(bag.position);
    const a = grip(-0.039, -0.028, 0.053).lerp(new V(-0.449, 1.082 + breathA, 2.703), release);
    const b = grip(-0.084, 0.035, -0.089).lerp(new V(-0.012, 1.072 + breathA, 2.71), release);
    tang.right(local(shop, a), 0.28 - 0.28 * give, 0.09, -0.09);
    tang.left(local(shop, b), -0.1 - 0.17 * give, -0.66, 0.025);
    const c = new V(0.388, 1.078 + breathZ, 3.41).lerp(grip(0.109, 0.313, 0.019), accept);
    zhou.right(local(street, c), Math.PI + 0.29, -0.14 * accept, 0.1 + 0.58 * accept);
    if (hat) {
      if (variant === "market") {
        hat.position.set(-0.305, 0.86 + breathZ, -0.04);
        hat.rotation.set(0.04, -0.35, 0.08);
      } else {
        hat.position.set(-0.265, 0.923 + breathZ, -0.056);
        hat.rotation.set(-0.67, -0.8, 0.71);
      }
    }
    zhou.left(new V(-0.326, 0.817 + breathZ, -0.168), Math.PI - 0.69, -0.5, -0.35);
  }
  update(0);
  return { root, update };
}
