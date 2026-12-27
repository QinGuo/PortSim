import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TangFilmVariant } from "./tang-variants.ts";

type XYZ = [number, number, number];
type Finish = T.MeshStandardMaterial;
const PI = Math.PI;
const TAU = PI * 2;

// The close-up model uses metres, with its origin on the shop floor and +Z facing the quay.
// The street version retains the eaves, cloth silhouette and sign. Its cupboards
// are behind the counter from an overhead camera, so no fine crockery is built.
export function createTangShop(lite = false, variant: TangFilmVariant = "nightshift"): T.Group {
  const shop = new T.Group();
  shop.name = "Tang_HandcraftedStorefront";
  let seed = 72631;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const batches = new Map<Finish, T.BufferGeometry[]>();
  const finish = (
    name: string,
    roughness: number,
    metalness = 0,
    options: T.MeshStandardMaterialParameters = {},
  ) => {
    const mat = new T.MeshStandardMaterial({ name, vertexColors: true, roughness, metalness, ...options });
    batches.set(mat, []);
    return mat;
  };
  const canvas = (w: number, h: number) => {
    const c = document.createElement("canvas");
    const scale = lite ? 0.25 : 1;
    c.width = w * scale;
    c.height = h * scale;
    const ctx = c.getContext("2d")!;
    ctx.scale(scale, scale);
    return ctx;
  };
  const texture = (c: CanvasRenderingContext2D, data = false) => {
    const tx = new T.CanvasTexture(c.canvas);
    tx.colorSpace = data ? T.NoColorSpace : T.SRGBColorSpace;
    tx.wrapS = tx.wrapT = T.RepeatWrapping;
    tx.anisotropy = 8;
    return tx;
  };
  const tint = (n: number) => "rgb(" + n + "," + n + "," + n + ")";
  // Three scales of detail: split grout, rolled glaze, subtle dots of kiln variation.
  const clay = canvas(512, 512),
    relief = canvas(512, 512);
  clay.fillStyle = "#c3bbb0";
  clay.fillRect(0, 0, 512, 512);
  relief.fillStyle = "#313131";
  relief.fillRect(0, 0, 512, 512);
  for (let j = 0; j < 8; j++)
    for (let i = 0; i < 8; i++) {
      const x = i * 64,
        y = j * 64;
      for (const ctx of [clay, relief]) {
        const bump = ctx === relief;
        ctx.beginPath();
        ctx.roundRect(x + 1, y + 1, 62, 62, 3.1);
        ctx.fillStyle = bump ? "#838383" : "#ddd6ce";
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(x + 2.2, y + 2.2, 59.6, 59.6, 3.6);
        ctx.fillStyle = bump ? "#c9c9c9" : tint(237 + rand() * 17);
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(x + 4.1, y + 4.1, 55.8, 55.8, 4.8);
        ctx.fillStyle = bump ? tint(221 + rand() * 15) : tint(235 + rand() * 20);
        ctx.fill();
      }
    }
  for (let i = 0; i < (lite ? 0 : 13000); i++) {
    clay.fillStyle = rand() > 0.6 ? "#fff9eb49" : "#82452212";
    clay.fillRect(rand() * 512, rand() * 512, 0.7 + rand(), 0.7 + rand());
  }
  const tiles = finish("Hand-glazed ceramics", 0.266, 0, {
    map: texture(clay),
    bumpMap: lite ? null : texture(relief, true),
    bumpScale: 0.011,
  });
  const oak = canvas(1024, 256);
  oak.fillStyle = "#fbedd5";
  oak.fillRect(0, 0, 1024, 256);
  for (let j = 0; j < (lite ? 50 : 1250); j++) {
    const y = rand() * 260,
      start = rand() * 1180 - 260;
    const end = start + 60 + rand() * 720;
    oak.beginPath();
    for (let x = start; x < end; x += 7) {
      const dy =
        1.6 * Math.sin(x * 0.014 + y * 0.04) +
        1.2 * Math.sin(x * 0.027 + y * 0.09) +
        8.0 * Math.exp(-Math.pow((x - 673) / 108, 2)) * Math.sin((y - 56) * 0.034);
      oak.lineTo(x, y + dy + rand() * 0.32);
    }
    oak.lineWidth = rand() * 0.98 + 0.22;
    oak.strokeStyle = rand() > 0.72 ? "#fffdea8a" : "rgba(122,57,13," + (0.052 + rand() * 0.235) + ")";
    oak.stroke();
  }
  const wood = finish("Quarter-sawn oak", 0.338, 0, {
    map: texture(oak),
    bumpMap: lite ? null : texture(oak, true),
    bumpScale: 0.0016,
  });
  const lacquer = finish("Pine lacquer", 0.36, 0.025);
  const pottery = finish("Enamel", 0.23, 0.04);
  const plaster = finish("Stone and lime", 0.78);
  const metal = finish("Antiqued brass", lite ? 0.42 : 0.34, lite ? 0.58 : 0.68);
  const iron = finish("Hearth iron", 0.54, 0.42);
  const lamp = finish("Warm opaline light", 0.32, 0, {
    emissive: 0xffb54a,
    emissiveIntensity: variant === "shuttered" ? 0.78 : 2.2,
  });
  const glass = finish("Shop glass", 0.12, 0.07, {
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: T.DoubleSide,
    envMapIntensity: 1.8,
  });
  const roof = finish("Kiln-fired pantile", 0.54);
  const pine = 0x134e47,
    pineDark = 0x0c3936,
    gold = 0xedb051,
    copper = 0xc27040,
    ivory = 0xffedd3,
    toast = 0xb37137;
  function put(geo: T.BufferGeometry, mat: Finish, color: number, at: XYZ, rot: XYZ = [0, 0, 0]) {
    const g = geo;
    const col = new T.Color(color),
      count = g.getAttribute("position").count;
    const rgb = new Float32Array(count * 3);
    // Keep indexed curved pieces, and preserve highlights over the lower contact tint.
    if (!g.index) g.setIndex(Array.from({ length: count }, (_, i) => i));
    const n = g.getAttribute("normal");
    for (let k = 0; k < count; k++) {
      const shade = 0.18 * Math.max(0, -n.getY(k));
      rgb[3 * k] = col.r * (1 - shade * 0.85);
      rgb[3 * k + 1] = col.g * (1 - shade);
      rgb[3 * k + 2] = col.b * (1 - shade * 1.14);
    }
    g.setAttribute("color", new T.BufferAttribute(rgb, 3));
    g.rotateX(rot[0]);
    g.rotateY(rot[1]);
    g.rotateZ(rot[2]);
    g.translate(...at);
    batches.get(mat)!.push(g);
  }
  function box(m: Finish, c: number, at: XYZ, size: XYZ, r = 0, rot: XYZ = [0, 0, 0]) {
    if (lite && Math.max(...size) < 0.16) return;
    const g = r && !lite ? new RoundedBoxGeometry(...size, r > 0.027 ? 2 : 1, r) : new T.BoxGeometry(...size);
    if (m === tiles || m === wood) {
      const uv = g.getAttribute("uv"),
        p = g.getAttribute("position"),
        n = g.getAttribute("normal");
      for (let k = 0; k < uv.count; k++) {
        const x = p.getX(k) + at[0],
          y = p.getY(k) + at[1],
          z = p.getZ(k) + at[2];
        const a = Math.abs(n.getX(k)) > 0.7,
          b = Math.abs(n.getY(k)) > 0.7;
        if (m === wood) uv.setXY(k, (a ? z : x) * 0.38, (b ? z : y) * 1.28);
        else uv.setXY(k, (a ? z : x) / 1.36, (b ? z : y) / 1.36);
      }
    }
    put(g, m, c, at, rot);
  }
  function pipe(m: Finish, c: number, a: XYZ, b: XYZ, r: number, segments = 12) {
    if (lite && r < 0.024) return;
    if (lite) segments = Math.min(8, segments);
    const v = new T.Vector3(...a),
      e = new T.Vector3(...b),
      delta = e.clone().sub(v);
    const g = new T.CylinderGeometry(r, r, delta.length(), segments);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize()));
    put(g, m, c, v.lerp(e, 0.5).toArray());
  }
  function ball(m: Finish, c: number, at: XYZ, s: XYZ) {
    if (lite && Math.max(...s) < 0.045) return;
    put(new T.SphereGeometry(1, lite ? 7 : 12, lite ? 4 : 8).scale(...s), m, c, at);
  }
  function lathe(m: Finish, c: number, at: XYZ, profile: [number, number][], segments = 18) {
    if (lite) segments = Math.min(8, segments);
    put(
      new T.LatheGeometry(
        profile.map(([x, y]) => new T.Vector2(x, y)),
        segments,
      ),
      m,
      c,
      at,
    );
  }
  // Joinery and service opening. The open return and sill also read from the road.
  box(plaster, 0xae9882, [0, 0.05, 0], [6.1, 0.1, 5.65], 0.035);
  box(tiles, 0xe8ccb0, [0, 2.24, -2.58], [5.96, 4.32, 0.28]);
  box(tiles, ivory, [0, 3.89, 2.565], [5.96, 1.08, 0.35], 0.018);
  for (const side of [-1, 1]) {
    const x = side * 2.82;
    box(tiles, ivory, [x, 2.23, -1.38], [0.32, 4.39, 2.55]);
    box(tiles, ivory, [x, 0.5, 1.25], [0.32, 0.95, 2.8]);
    box(tiles, ivory, [x, 3.82, 1.25], [0.32, 1.2, 2.8]);
    box(tiles, ivory, [side * 2.61, 2.18, 2.51], [0.74, 4.34, 0.47], 0.026);
    box(tiles, 0x267167, [side * 2.61, 0.45, 2.53], [0.77, 0.86, 0.48], 0.015);
    box(lacquer, pineDark, [side * 2.28, 2.07, 2.695], [0.15, 2.53, 0.23], 0.019);
    box(lacquer, pine, [side * 1.86, 2.09, 2.73], [0.09, 2.28, 0.15], 0.016);
    box(glass, 0x93c5c9, [side * 2.06, 2.11, 2.735], [0.37, 2.18, 0.016]);
    for (const y of [1.75, 2.55]) box(lacquer, pine, [2.07 * side, y, 2.75], [0.42, 0.056, 0.105], 0.009);
    for (const y of [0.99, 3.23]) {
      box(lacquer, pine, [side * 2.94, y, 1.08], [0.53, 0.135, 2.69], 0.028);
      box(metal, gold, [side * 3.2, y + 0.035, 1.08], [0.027, 0.027, 2.62], 0.006);
    }
    for (const z of [-0.17, 0.45, 1.08, 1.71, 2.33])
      box(lacquer, pine, [side * 3.06, 2.1, z], [0.115, 2.25, 0.104], 0.016);
    for (const y of [1.84, 2.65]) box(lacquer, pine, [side * 3.06, y, 1.08], [0.12, 0.074, 2.62], 0.01);
    box(glass, 0x8ab6bf, [side * 3.045, 2.1, 1.08], [0.014, 2.21, 2.58]);
    for (const z of [-0.19, 2.32]) box(lacquer, pineDark, [side * 2.87, 2.1, z], [0.38, 2.26, 0.085], 0.012);
    box(lacquer, pineDark, [side * 2.985, 0.18, 0], [0.07, 0.24, 5.42]);
  }
  box(lacquer, pineDark, [0, 3.24, 2.737], [5.94, 0.18, 0.16], 0.015);
  for (const x of [-1.4, -0.7, 0, 0.7, 1.4]) box(lacquer, pine, [x, 3.14, 2.72], [0.048, 0.31, 0.11], 0.009);
  box(lacquer, pine, [0, 2.99, 2.718], [4.46, 0.078, 0.13], 0.011);
  box(glass, 0xafcfd5, [0, 3.105, 2.704], [4.46, 0.246, 0.012]);
  box(tiles, 0x277567, [0, 0.48, 2.865], [4.86, 0.84, 0.63], 0.015);
  box(lacquer, pineDark, [0, 0.095, 2.881], [4.93, 0.18, 0.67], 0.023);
  box(wood, 0x96522c, [0, 0.866, 2.985], [5.01, 0.115, 0.635], 0.026);
  box(wood, 0xd4904c, [0, 0.931, 2.965], [5.1, 0.138, 0.79], 0.045);
  box(wood, 0xce8a4e, [2.34, 0.931, 2.1], [0.42, 0.138, 1.06], 0.034);
  box(metal, gold, [0, 0.91, 3.362], [5.01, 0.009, 0.007]);
  for (const x of [-2.21, -1.36, -0.51, 0.51, 1.36, 2.21]) {
    box(wood, 0xaf713e, [x, 0.485, 3.186], [0.058, 0.69, 0.07], 0.009);
    pipe(metal, 0xb58247, [x, 0.632, 3.2], [x, 0.852, 3.31], 0.027);
    ball(metal, gold, [x, 0.57, 3.221], [0.013, 0.013, 0.008]);
  }
  // Deep shelves behind the shopkeeper, alternating glazed storage jars, bowls and folded trays.
  box(wood, 0x744429, [0, 1.86, -0.78], [5.44, 3.74, 0.16]);
  box(tiles, 0xc0a689, [0, 2.12, -0.653], [4.94, 2.48, 0.1]);
  box(lacquer, 0x376357, [0, 0.54, -0.29], [5.28, 0.96, 0.86], 0.015);
  if (!lite)
    for (let j = 0; j < 6; j++) {
      const x = -2.12 + j * 0.85;
      box(lacquer, 0x285347, [x, 0.57, 0.165], [0.78, 0.78, 0.075], 0.02);
      box(lacquer, 0x3d7060, [x, 0.57, 0.2], [0.66, 0.65, 0.043], 0.014);
      ball(metal, gold, [x + 0.235, 0.79, 0.25], [0.033, 0.033, 0.039]);
    }
  for (const x of [-2.37, -0.86, 0.97, 2.37]) box(wood, 0x814422, [x, 2.02, -0.35], [0.083, 2.16, 0.52], 0.014);
  if (lite) {
    for (let j = 0; j < 4; j++) {
      const y = 1.04 + j * 0.59;
      box(wood, 0xaa6636, [0, y, -0.25], [5.26, 0.084, 0.87], 0.012);
      if (j > 0) box(lamp, 0xffcf7d, [0, y - 0.06, 0.08], [4.73, 0.075, 0.12]);
    }
    box(lamp, 0xffcb74, [0, 1.92, -0.56], [4.68, 1.68, 0.06]);
    box(lamp, 0xffcf7d, [0, 2.86, 1.45], [4.55, 0.14, 1.35]);
  }
  if (!lite)
    for (let j = 0; j < 4; j++) {
      const y = 1.04 + j * 0.59;
      box(wood, 0xaa6636, [0, y, -0.25], [5.26, 0.084, 0.87], 0.012);
      box(metal, 0xb37a3b, [0, y + 0.01, 0.19], [5.17, 0.015, 0.015]);
      box(wood, 0x743a21, [0, y - 0.037, 0.172], [5.268, 0.036, 0.043], 0.009);
      if (j < 3)
        for (const x of [-2.37, -0.86, 0.97, 2.37]) {
          box(wood, 0x63361f, [x, y + 0.109, -0.334], [0.112, 0.124, 0.53], 0.005);
          box(metal, 0xcb8e4e, [x, y + 0.176, -0.335], [0.12, 0.014, 0.538], 0.004);
          ball(metal, gold, [x, y + 0.113, -0.057], [0.018, 0.018, 0.015]);
        }
      if (j > 0) box(lamp, 0xffbd60, [0, y - 0.056, -0.02], [4.73, 0.018, 0.027]);
      for (let i = 0; i < 9; i++) {
        const x = (i - 4) * 0.515 + (rand() - 0.5) * 0.05;
        if ((j === 3 && i % 2) || Math.abs(x + 0.86) < 0.19 || Math.abs(x - 0.97) < 0.19) continue;
        const z = -0.195 + rand() * 0.146,
          base = y + 0.044;
        if ((i === 5 && j === 1) || (i === 7 && j === 2) || (i === 1 && j === 0)) {
          // Glazed sauce flasks of different heights, with slip-dipped collars and corks.
          for (const d of [-1, 1]) {
            const bx = x + d * 0.107,
              h = d < 0 ? 0.34 : 0.422;
            lathe(
              pottery,
              d < 0 ? 0x278575 : 0xb75a2c,
              [bx, base, z],
              [
                [0.056, 0],
                [0.079, 0.015],
                [0.088, h * 0.45],
                [0.081, h * 0.56],
                [0.037, h * 0.73],
                [0.031, h * 0.95],
                [0.04, h],
                [0, h],
              ],
              16,
            );
            pipe(pottery, ivory, [bx, base + h * 0.9, z], [bx, base + h * 0.956, z], 0.039);
            pipe(wood, 0xb56931, [bx, base + h, z], [bx, base + h + 0.036, z], 0.028);
            box(plaster, 0xffda93, [bx, base + h * 0.35, z + 0.09], [0.079, 0.096, 0.008]);
            box(lacquer, 0xb43119, [bx, base + h * 0.35, z + 0.096], [0.037, 0.037, 0.004], 0, [0, 0, 0.785]);
          }
          continue;
        }
        // Small resting rings put contact at the foot of each steam tray and jar.
        pipe(
          wood,
          0x623014,
          [x, base - 0.004, z],
          [x, base + 0.004, z],
          (i + j) % 3 === 0 ? 0.076 : (i + j) % 3 === 1 ? 0.134 : 0.202,
          18,
        );
        if ((i + j) % 3 === 0) {
          const n = 2 + Math.floor(4 * rand());
          for (let k = 0; k < n; k++) {
            lathe(
              pottery,
              k % 2 ? 0xffefd3 : 0x79ad9c,
              [x, base + 0.053 * k, z],
              [
                [0.063, 0],
                [0.068, 0.018],
                [0.127, 0.048],
                [0.18, 0.124],
                [0.179, 0.135],
                [0.165, 0.135],
                [0.145, 0.1],
                [0.055, 0.023],
                [0, 0.022],
              ],
              14,
            );
          }
        } else if ((i + j) % 3 === 1) {
          const h = 0.18 + rand() * 0.12;
          lathe(
            pottery,
            [0x437769, 0xc87845, 0xf1d5ad, 0x376874][(i + 2 * j) % 4],
            [x, base, z],
            [
              [0.109, 0],
              [0.137, 0.019],
              [0.157, h * 0.55],
              [0.149, h * 0.88],
              [0.102, h],
              [0.106, h + 0.03],
              [0, h + 0.03],
            ],
            16,
          );
          pipe(wood, toast, [x, base + h + 0.03, z], [x, base + h + 0.066, z], 0.12, 16);
          ball(metal, gold, [x, base + h + 0.076, z], [0.029, 0.032, 0.029]);
          box(plaster, 0xffebbf, [x, base + h * 0.54, z + 0.159], [0.095, 0.096, 0.008], 0.003);
          box(lacquer, 0xbd452e, [x, base + h * 0.54, z + 0.165], [0.036, 0.036, 0.006], 0, [0, 0, 0.785]);
          pipe(metal, 0xcc8a41, [x, base + h + 0.029, z], [x, base + h + 0.039, z], 0.123, 18);
        } else {
          const n = 2 + Math.floor(3 * rand());
          for (let k = 0; k < n; k++) {
            pipe(wood, 0xe0ac64, [x, base + k * 0.106, z], [x, base + k * 0.106 + 0.103, z], 0.194, 20);
            pipe(wood, 0x96562c, [x, base + k * 0.106 + 0.087, z], [x, base + k * 0.106 + 0.102, z], 0.197, 20);
          }
        }
      }
    }
  if (!lite) {
    // Counter order slips and wooden pegs, hung clear of the handoff.
    pipe(metal, gold, [-2.26, 2.71, 2.84], [-1.83, 2.71, 2.84], 0.012, 8);
    const slipColors =
      variant === "market"
        ? [0x74ceca, 0x8fd6c8, 0xf9ecd2]
        : variant === "xiaoman"
          ? [0xffdda0, 0xffe9bf, 0xf9ecd2]
          : [0xffdda0, 0xf9ecd2, 0xf6b38a];
    for (let k = 0; k < 3; k++) {
      const x = -2.185 + k * 0.139;
      box(
        plaster,
        slipColors[k],
        [x, 2.57 - 0.014 * k, 2.86],
        [0.115, 0.245 + 0.027 * k, 0.004],
        0,
        [0, 0, (k - 1) * 0.053],
      );
      box(wood, toast, [x, 2.702, 2.875], [0.028, 0.074, 0.026], 0.006);
      for (let j = 0; j < 4; j++)
        box(lacquer, 0xa85737, [x - 0.008, 2.636 - j * 0.035, 2.865], [j === 3 ? 0.033 : 0.066, 0.006, 0.002]);
    }
    if (variant === "shuttered") {
      // Crossed-out lead night-shift order slip and half-lowered corrugated roller shutter.
      box(lacquer, 0xbd452e, [-2.185, 2.57, 2.868], [0.165, 0.022, 0.006], 0.002, [0, 0, 0.62]);
      box(iron, 0x3a4f52, [0, 3.41, 2.77], [5.48, 0.16, 0.16], 0.015);
      for (let r = 0; r < 14; r++) {
        const sy = 1.72 + r * 0.125;
        box(lacquer, r % 2 ? 0x1b4642 : 0x22514d, [0, sy, 2.79], [5.38, 0.112, 0.042], 0.006);
      }
      box(metal, gold, [0, 1.66, 2.795], [5.42, 0.056, 0.068], 0.008);
    } else if (variant === "market") {
      // Quiet empty folded oak stool beside the east post echoing Old Zhou's absent shift.
      const sx = 2.16,
        sz = 3.22;
      box(wood, toast, [sx, 0.455, sz], [0.36, 0.038, 0.28], 0.008);
      for (const lx of [-0.13, 0.13]) {
        pipe(wood, 0x8b552c, [sx + lx, 0, sz - 0.105], [sx + lx, 0.44, sz + 0.085], 0.018, 8);
        pipe(wood, 0x8b552c, [sx + lx, 0, sz + 0.105], [sx + lx, 0.44, sz - 0.085], 0.018, 8);
      }
      pipe(wood, 0x7a4824, [sx - 0.13, 0.18, sz], [sx + 0.13, 0.18, sz], 0.014, 8);
    } else if (variant === "xiaoman") {
      // Commemorative tide-timetable plaque on the east inner mullion.
      box(wood, 0x6b3921, [2.16, 2.38, 2.86], [0.46, 0.62, 0.034], 0.01);
      box(plaster, 0xf9e9c1, [2.16, 2.38, 2.882], [0.38, 0.54, 0.012], 0.004);
      box(lacquer, 0x205d53, [2.16, 2.57, 2.89], [0.34, 0.072, 0.006], 0.002);
      for (let row = 0; row < 5; row++) {
        box(lacquer, row === 1 ? 0xbd452e : 0x3b4d52, [2.16, 2.46 - row * 0.068, 2.89], [0.28, 0.014, 0.004]);
      }
    }
    // A row of tea cups on brass hooks beneath the upper pass shelf.
    for (const x of [-1.64, -1.29, 1.31, 1.67]) {
      pipe(metal, gold, [x, 2.67, 0.13], [x, 2.79, 0.13], 0.008, 8);
      put(new T.TorusGeometry(0.052, 0.013, 6, 14), pottery, 0xe3c38c, [x, 2.625, 0.13]);
      lathe(
        pottery,
        x > 0 ? 0x6ba494 : 0xe7b777,
        [x, 2.465, 0.13],
        [
          [0.062, 0],
          [0.075, 0.02],
          [0.085, 0.113],
          [0.07, 0.125],
          [0, 0.125],
        ],
        16,
      );
      pipe(metal, 0xbf7d3d, [x, 2.49, 0.13], [x, 2.51, 0.13], 0.075, 16);
    }
  }
  // Hammered copper hot-water pipe with a six-spoke hand wheel.
  const px = 2.56,
    pz = 2.874;
  pipe(metal, copper, [px, 1.11, pz], [px, 3.32, pz], 0.055, 18);
  for (const y of [1.11, 3.32]) {
    pipe(metal, copper, [px, y, 2.72], [px, y, pz], 0.055);
    ball(metal, copper, [px, y, pz], [0.056, 0.056, 0.056]);
    pipe(metal, gold, [px, y, 2.73], [px, y, 2.78], 0.112, 18);
  }
  for (const y of [1.24, 1.62, 2.145, 2.37, 3.1]) {
    pipe(metal, 0xb76e32, [px, y - 0.031, pz], [px, y + 0.031, pz], 0.075, 18);
    pipe(metal, gold, [px, y + 0.017, pz], [px, y + 0.028, pz], 0.078, 18);
  }
  pipe(metal, copper, [px, 2.25, pz], [px, 2.25, 3.075], 0.067);
  put(new T.TorusGeometry(0.194, 0.021, 8, 32), metal, gold, [px, 2.25, 3.066]);
  for (let n = 0; n < 6; n++)
    pipe(
      metal,
      gold,
      [px, 2.25, 3.062],
      [px + Math.cos((n * PI) / 3) * 0.187, 2.25 + Math.sin((n * PI) / 3) * 0.187, 3.062],
      0.014,
      8,
    );
  pipe(metal, 0xba702e, [px, 2.25, 3.066], [px, 2.25, 3.12], 0.046, 6);
  // Pendant enamel shades with brass rolled rims, warm glass and finials.
  for (const x of [-1.47, 1.47]) {
    const z = 2.96;
    pipe(metal, gold, [x, 2.95, z], [x, 3.267, z], 0.018);
    pipe(metal, gold, [x, 3.27, 2.72], [x, 3.27, z], 0.028);
    lathe(
      metal,
      gold,
      [x, 2.94, z],
      [
        [0.092, 0],
        [0.088, 0.049],
        [0.05, 0.072],
        [0.047, 0.106],
        [0.022, 0.11],
      ],
      20,
    );
    lathe(
      pottery,
      0xfff0d1,
      [x, 2.754, z],
      [
        [0.234, 0],
        [0.236, 0.024],
        [0.231, 0.055],
        [0.215, 0.092],
        [0.184, 0.141],
        [0.134, 0.18],
        [0.065, 0.206],
        [0, 0.206],
      ],
      32,
    );
    put(new T.TorusGeometry(0.236, 0.012, 7, 36), metal, gold, [x, 2.754, z], [PI / 2, 0, 0]);
    if (!lite) {
      put(new T.TorusGeometry(0.226, 0.006, 7, 36), metal, gold, [x, 2.818, z], [PI / 2, 0, 0]);
      put(new T.TorusGeometry(0.102, 0.01, 7, 28), metal, gold, [x, 2.947, z], [PI / 2, 0, 0]);
    }
    ball(lamp, 0xffedaf, [x, lite ? 2.71 : 2.755, z], [0.218, lite ? 0.095 : 0.045, 0.218]);
  }
  // Enamel fascia. Paint lettering into the sign only, never into the scene background.
  const sign = canvas(1792, 384);
  const bg = sign.createLinearGradient(0, 0, 0, 384);
  bg.addColorStop(0, "#17453c");
  bg.addColorStop(0.48, "#235d4d");
  bg.addColorStop(1, "#123d38");
  sign.fillStyle = bg;
  sign.fillRect(0, 0, 1792, 384);
  for (let i = 0; i < 2400; i++) {
    sign.fillStyle = rand() < 0.5 ? "#ffeeb10b" : "#12231614";
    sign.fillRect(rand() * 1792, rand() * 384, rand() * 86, 0.6 + rand());
  }
  sign.strokeStyle = "#e0bb73";
  for (const d of [16, 27]) {
    sign.lineWidth = d === 16 ? 6 : 2;
    sign.beginPath();
    sign.roundRect(d, d, 1792 - 2 * d, 384 - 2 * d, 13);
    sign.stroke();
  }
  const foil = sign.createLinearGradient(0, 57, 0, 321);
  foil.addColorStop(0, "#f7cb73");
  foil.addColorStop(0.48, "#fff1b4");
  foil.addColorStop(1, "#f0b968");
  sign.fillStyle = foil;
  sign.textAlign = "center";
  sign.textBaseline = "middle";
  sign.font = '900 260px "Noto Serif CJK SC","Songti SC","SimSun",serif';
  sign.shadowOffsetY = 7;
  sign.shadowBlur = 3;
  sign.shadowColor = "#092822";
  for (let k = 0; k < 4; k++) sign.fillText("阿棠早点"[k], 896 + (k - 1.5) * 307, 187);
  sign.shadowColor = "transparent";
  for (const x of [164, 1628]) {
    sign.strokeStyle = "#efca7e";
    sign.lineWidth = 5;
    sign.beginPath();
    sign.arc(x, 192, 84, 0, TAU);
    sign.stroke();
    sign.beginPath();
    sign.ellipse(x, 213, 51, 34, 0, 0, TAU);
    sign.fill();
    for (const h of [-1, 1]) {
      sign.beginPath();
      sign.ellipse(x + 19 * h, 164, 12, 33, h * 0.32, 0, TAU);
      sign.fill();
      sign.fillStyle = "#285346";
      sign.beginPath();
      sign.arc(x + h * 23, 209, 5, 0, TAU);
      sign.fill();
      sign.fillStyle = foil;
    }
  }
  const signMat = finish("阿棠早点 · painted sign", 0.43, 0.08, { map: texture(sign) });
  box(wood, 0x6b3921, [0, 3.955, 2.82], [4.08, 0.91, 0.172], 0.047);
  box(metal, gold, [0, 3.955, 2.907], [3.99, 0.853, 0.054], 0.022);
  put(new T.PlaneGeometry(3.945, 0.812), signMat, 0xffffff, [0, 3.955, 2.937]);
  for (const x of [-1.948, 1.948])
    for (const y of [3.566, 4.344]) ball(metal, gold, [x, y, 2.933], [0.019, 0.019, 0.014]);
  // Stitched persimmon-and-cream canvas. Independent arcs hold tension between the battens.
  const weave = canvas(256, 256);
  weave.fillStyle = "#f6f2eb";
  weave.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 3) {
    weave.fillStyle = "rgba(123,70,28," + (0.045 + rand() * 0.11) + ")";
    weave.fillRect(i, 0, 1, 256);
    weave.fillRect(0, i, 256, 1);
  }
  for (let i = 0; i < (lite ? 0 : 3600); i++) {
    weave.fillStyle = rand() < 0.5 ? "#fff9dc5c" : "#7f533326";
    weave.fillRect(rand() * 256, rand() * 256, rand() * 5, 1.1);
  }
  const fabric = finish("Woven awning", 0.91, 0, {
    side: T.DoubleSide,
    map: texture(weave),
    bumpMap: lite ? null : texture(weave, true),
    bumpScale: 0.0016,
  });
  const strips = 13,
    stripeWidth = 5.72 / strips;
  const canopy = (s: number, u: number, v: number): XYZ => {
    const x = (s + u) * stripeWidth - 2.86,
      fold = Math.sin(u * PI),
      bow = 1 - (x / 2.86) ** 2;
    if (v <= 1)
      return [
        x,
        3.46 - 0.491 * v - 0.078 * Math.sin(PI * v) - 0.036 * bow * v - 0.02 * fold * Math.sin(PI * v),
        2.76 + 1.29 * v,
      ];
    const k = (v - 1) * 4;
    return [
      x,
      2.969 - 0.036 * bow - 0.19 * k - 0.042 * fold * k,
      4.05 + 0.023 * Math.sin(k * PI) + 0.004 * fold,
    ];
  };
  for (let s = 0; s < strips; s++) {
    const vert: number[] = [],
      tex: number[] = [],
      idx: number[] = [];
    const nu = lite ? 3 : 8,
      nv = lite ? 5 : 15;
    for (let j = 0; j <= nv; j++) {
      const v = lite ? j / 4 : j <= 10 ? j / 10 : 1 + (j - 10) / 20;
      for (let i = 0; i <= nu; i++) {
        const u = i / nu;
        vert.push(...canopy(s, u, v));
        tex.push((s + u) * 0.82, v * 2.65);
        const a = j * (nu + 1) + i;
        if (i < nu && j < nv) idx.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(vert, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(tex, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    put(g, fabric, s % 2 ? 0xffefcf : 0xdf5425, [0, 0, 0]);
    if (lite) continue;
    const hem = Array.from({ length: 9 }, (_, i) => new T.Vector3(...canopy(s, i / 8, 1.25)));
    put(new T.TubeGeometry(new T.CatmullRomCurve3(hem), 8, 0.009, 5), fabric, 0xffda9a, [0, 0, 0]);
    if (s > 0) {
      const seam = Array.from({ length: 9 }, (_, i) => new T.Vector3(...canopy(s, 0, i / 8)));
      put(new T.TubeGeometry(new T.CatmullRomCurve3(seam), 8, 0.005, 4), fabric, 0xf3bd85, [0, 0, 0]);
    }
  }
  pipe(metal, 0xda9441, [-2.934, 2.889, 3.99], [2.934, 2.889, 3.99], 0.033);
  pipe(metal, gold, [-2.93, 3.425, 2.801], [2.93, 3.425, 2.801], 0.04);
  for (const h of [-1, 1]) {
    const x = h * 2.826;
    pipe(metal, gold, [x, 3.386, 2.792], [x, 2.889, 3.99], 0.032);
    pipe(metal, gold, [x, 2.49, 2.767], [x, 2.889, 3.99], 0.025);
    box(metal, 0xbe763b, [x, 2.52, 2.769], [0.133, 0.276, 0.066], 0.021);
    pipe(metal, gold, [x, 2.9, 2.765], [x, 2.743, 3.544], 0.019);
    ball(metal, 0xaa6037, [x, 2.745, 3.545], [0.047, 0.047, 0.047]);
    for (const y of [2.421, 2.604]) ball(metal, gold, [x, y, 2.809], [0.02, 0.02, 0.018]);
    for (const [y, z] of [
      [3.42, 2.81],
      [2.889, 3.99],
    ])
      ball(metal, gold, [2.956 * h, y, z], [0.062, 0.067, 0.067]);
  }

  // White gables and overlapping courses. Each shingle has a curved crown and a turned lower edge.
  box(lacquer, pineDark, [0, 4.433, 0], [6.22, 0.147, 5.76], 0.024);
  box(wood, 0xb87441, [0, 4.513, 0], [6.29, 0.088, 5.82], 0.013);
  const gable = new T.Shape();
  gable.moveTo(-3.08, 0);
  gable.lineTo(3.08, 0);
  gable.lineTo(0, 1.34);
  gable.closePath();
  for (const h of [-1, 1]) {
    put(new T.ExtrudeGeometry(gable, { depth: 0.14, bevelEnabled: false }), plaster, 0xf5dcbb, [
      0,
      4.54,
      h * 2.635 - 0.07,
    ]);
    const pitch = Math.atan2(1.37, 3.23);
    box(wood, 0x753927, [h * 1.609, 5.169, 0], [3.542, 0.122, 6.03], 0.02, [0, 0, -h * pitch]);
    for (let course = 0; course < 9; course++) {
      const tileWidth = 6.09 / 21,
        center = (course * 3.23) / 9;
      if (lite) {
        box(
          roof,
          course % 2 ? 0xc6492a : 0xd45330,
          [h * (center + 0.193), 5.897 - (center + 0.19) * Math.tan(pitch), 0],
          [0.444, 0.122, 6.09],
          0,
          [0, 0, -h * (pitch - 0.085)],
        );
        continue;
      }
      for (let j = 0; j < 21; j++) {
        const vert: number[] = [],
          tex: number[] = [],
          idx: number[] = [];
        for (let k = 0; k < 3; k++) {
          const slope = center + [0, 0.386, 0.398][k];
          for (let q = 0; q < 7; q++) {
            const v = q / 6;
            const crown = 0.058 * Math.sin(v * PI) ** 1.6;
            const y = 5.937 - slope * Math.tan(pitch) + crown + [0, 0.034, -0.019][k];
            vert.push(slope * h, y, (j + v - 10.5) * tileWidth);
            tex.push(v, k * 0.5);
            const a = k * 7 + q;
            if (k < 2 && q < 6) {
              if (h > 0) idx.push(a, a + 1, a + 7, a + 7, a + 1, a + 8);
              else idx.push(a, a + 7, a + 1, a + 7, a + 8, a + 1);
            }
          }
        }
        const g = new T.BufferGeometry();
        g.setAttribute("position", new T.Float32BufferAttribute(vert, 3));
        g.setAttribute("uv", new T.Float32BufferAttribute(tex, 2));
        g.setIndex(idx);
        g.computeVertexNormals();
        const hues = [0xbc4528, 0xc7492c, 0xcb5131, 0xd45330, 0xbd472b, 0xd45d3b];
        put(g, roof, hues[Math.floor(rand() * hues.length)], [0, 0, 0]);
      }
    }
    if (lite)
      for (let j = 0; j < 21; j++) {
        const z = ((j - 10) * 6.09) / 21;
        pipe(roof, 0xd96036, [0, 5.993, z], [3.24 * h, 4.617, z], 0.043, 5);
      }
    for (const z of [-3.029, 3.029]) {
      box(roof, 0x9a3422, [h * 1.612, 5.223, z], [3.56, 0.157, 0.105], 0.027, [0, 0, -h * pitch]);
    }
    pipe(metal, 0xb3693e, [3.226 * h, 4.497, -3.044], [3.226 * h, 4.497, 3.044], 0.076, 16);
  }
  // The arched attic vent echoes the rising sun over Linwan in the harbour insignia.
  const vent = new T.Shape();
  vent.moveTo(-0.55, 0);
  vent.absarc(0, 0, 0.55, PI, 0, true);
  vent.closePath();
  put(new T.ShapeGeometry(vent), lacquer, pineDark, [0, 4.71, 2.721]);
  put(new T.TorusGeometry(0.55, 0.042, 8, 32, PI), metal, gold, [0, 4.71, 2.73]);
  for (let k = 1; k < 8; k++) {
    const a = (PI * k) / 8;
    pipe(metal, 0xd0a364, [0, 4.71, 2.737], [0.529 * Math.cos(a), 4.71 + 0.529 * Math.sin(a), 2.737], 0.015, 8);
  }
  put(new T.TorusGeometry(0.205, 0.023, 8, 24, PI), metal, gold, [0, 4.71, 2.759]);
  box(lacquer, pine, [0, 4.71, 2.75], [1.28, 0.076, 0.11], 0.015);
  for (const h of [-1, 1]) {
    box(wood, 0xb86939, [1.504 * h, 5.125, 2.727], [3.26, 0.095, 0.11], 0.017, [0, 0, -h * 0.401]);
    for (let k = 0; k < 3; k++) {
      const height = 0.77 - k * 0.159;
      box(
        wood,
        0xc2834c,
        [h * (1.018 + k * 0.375), 4.548 + height * 0.5, 2.729],
        [0.064, height, 0.082],
        0.009,
      );
    }
  }
  pipe(roof, 0x982d20, [0, 5.934, -3.08], [0, 5.934, 3.08], 0.146, 20);
  if (!lite)
    for (let j = 0; j < 14; j++)
      pipe(roof, 0xd75833, [0, 5.951, -3.07 + j * 0.44], [0, 5.951, -2.664 + j * 0.44], 0.151, 20);
  pipe(roof, 0xedd1a2, [0, 5.936, 3.06], [0, 5.936, 3.115], 0.146, 24);
  pipe(roof, 0xab452b, [0, 5.936, 3.105], [0, 5.936, 3.125], 0.082, 20);
  lathe(
    iron,
    0x334046,
    [1.35, 5.08, 0.855],
    [
      [0.4, 0],
      [0.4, 0.34],
      [0.33, 0.4],
      [0.302, 1.318],
      [0.28, 1.35],
      [0.23, 1.35],
      [0.23, 0.78],
    ],
    24,
  );
  for (const y of [5.605, 6.197, 6.42])
    pipe(metal, 0xb17946, [1.35, y - 0.03, 0.855], [1.35, y + 0.03, 0.855], 0.337, 24);
  for (const s of [-1, 1])
    pipe(iron, 0x50453b, [1.35 + s * 0.233, 6.395, 0.855], [1.35 + s * 0.233, 6.58, 0.855], 0.024);
  lathe(
    pottery,
    0xf5ddae,
    [1.35, 6.54, 0.855],
    [
      [0, 0],
      [0.42, 0],
      [0.423, 0.042],
      [0.253, 0.095],
      [0, 0.11],
    ],
    24,
  );
  // Static meshes are batched per finish to keep the detail pass inexpensive.
  for (const [m, group] of batches) {
    if (!group.length) continue;
    const geo = mergeGeometries(group, false);
    const mesh = new T.Mesh(geo, m);
    mesh.name = "Tang_" + m.name;
    mesh.castShadow = m !== glass && m !== lamp;
    mesh.receiveShadow = true;
    shop.add(mesh);
    for (const g of group) g.dispose();
  }
  return shop;
}
