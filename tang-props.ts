// Close-range props in shop-local metres. Static shapes are batched by finish,
// keeping the steamers and flowers independent of the harbour's animation clock.
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type XYZ = [number, number, number];
type Ring = [number, number];
const PI = Math.PI,
  TAU = PI * 2;

export function createTangProps(lite = false): T.Group {
  const root = new T.Group();
  root.name = "AhTang_FreshBreakfast";
  const batches = new Map<T.Material, T.BufferGeometry[]>();
  let seed = 14351;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const pick = <E>(v: E[]) => v[Math.floor(rnd() * v.length)];
  const texture = (w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) => {
    const canvas = document.createElement("canvas");
    const scale = lite ? 0.25 : 1;
    canvas.width = w * scale;
    canvas.height = h * scale;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(scale, scale);
    paint(ctx);
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  };
  const surface = (name: string, roughness: number, params: T.MeshStandardMaterialParameters = {}) => {
    const m = new T.MeshStandardMaterial({ roughness, vertexColors: true, ...params });
    m.name = "TangProps_" + name;
    return m;
  };
  const matte = surface("Dough", 0.79);
  const glaze = surface("Glaze", 0.24);
  const brass = surface("Brass", 0.34, { metalness: 0.68 });
  const petals = surface("Leaves", 0.69, { side: T.DoubleSide });
  const woodMap = texture(1536, 192, (c) => {
    c.fillStyle = "#f5e7d7";
    c.fillRect(0, 0, 1536, 192);
    for (let i = 0; i < (lite ? 280 : 2700); i++) {
      const x = rnd() * 1640 - 100,
        y = rnd() * 192;
      c.strokeStyle = i % 2 ? "rgba(126,68,27,.27)" : "rgba(255,252,231,.72)";
      c.lineWidth = 0.45 + rnd() * 1.35;
      c.beginPath();
      c.moveTo(x, y);
      c.bezierCurveTo(x + 19, y + rnd() * 2, x + 30, y - rnd(), x + rnd() * 110 + 10, y + rnd());
      c.stroke();
    }
  });
  const wood = surface("SplitBamboo", 0.57, {
    map: woodMap,
    bumpMap: lite ? null : woodMap,
    bumpScale: 0.0011,
  });
  // Micropores in the dough catch raking light. The map stays exclusive
  // to the close camera and uses its own seeded noise.
  const dough = lite
    ? matte
    : (() => {
        const n = 192,
          data = new Uint8Array(n * n);
        let v = 181;
        for (let i = 0; i < data.length; i++) {
          v = (Math.imul(v, 1103515245) + 12345) >>> 0;
          data[i] = Math.floor(95 + (v / 4294967296) * 45);
        }
        const flour = new T.DataTexture(data, n, n, T.RedFormat);
        flour.wrapS = flour.wrapT = T.RepeatWrapping;
        flour.generateMipmaps = true;
        flour.minFilter = T.LinearMipmapLinearFilter;
        flour.magFilter = T.LinearFilter;
        flour.repeat.set(2, 1);
        flour.needsUpdate = true;
        return surface("Flour", 0.85, { bumpMap: flour, bumpScale: 0.00052 });
      })();
  const shadeMap = texture(96, 96, (c) => {
    const g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.63, "#ffffffcf");
    g.addColorStop(0.83, "#ffffff55");
    g.addColorStop(1, "#ffffff00");
    c.fillStyle = g;
    c.fillRect(0, 0, 96, 96);
  });
  const shade = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    opacity: 0.59,
    map: shadeMap,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  shade.name = "TangProps_Contact";
  let frame = new T.Matrix4();
  const dir = (pos: XYZ, rot: XYZ = [0, 0, 0], scale: XYZ = [1, 1, 1]) =>
    new T.Matrix4().compose(
      new T.Vector3(...pos),
      new T.Quaternion().setFromEuler(new T.Euler(...rot, "YXZ")),
      new T.Vector3(...scale),
    );
  function at(pos: XYZ, rot: XYZ, fn: () => void, size = 1) {
    const parent = frame;
    frame = frame.clone().multiply(dir(pos, rot, [size, size, size]));
    fn();
    frame = parent;
  }
  // The lower lip of turned pieces and the underside of every bun get a
  // warm, baked falloff, which also holds up with the shadow map disabled.
  function put(
    g: T.BufferGeometry,
    m: T.Material,
    tint: number,
    pos: XYZ,
    rot: XYZ = [0, 0, 0],
    scale: XYZ = [1, 1, 1],
    occlusion = 0.22,
  ) {
    const p = g.getAttribute("position");
    g.computeBoundingBox();
    const bb = g.boundingBox!;
    const invY = 1 / Math.max(0.00001, bb.max.y - bb.min.y);
    const col = new T.Color(tint),
      rgb = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const ao = occlusion * Math.pow(1 - (p.getY(i) - bb.min.y) * invY, 2.4);
      rgb[3 * i] = col.r * (1 - ao * 0.8);
      rgb[3 * i + 1] = col.g * (1 - ao);
      rgb[3 * i + 2] = col.b * (1 - ao * 1.12);
    }
    g.setAttribute("color", new T.BufferAttribute(rgb, 3));
    g.applyMatrix4(frame.clone().multiply(dir(pos, rot, scale)));
    if (!g.index) g.setIndex(Array.from({ length: p.count }, (_, i) => i));
    if (!batches.has(m)) batches.set(m, []);
    batches.get(m)!.push(g);
  }
  function ball(m: T.Material, color: number, pos: XYZ, size: XYZ, rot: XYZ = [0, 0, 0], n = 12, ao = 0.25) {
    put(
      new T.SphereGeometry(1, lite ? Math.min(n, 8) : n, lite ? 4 : Math.max(5, Math.ceil(n * 0.64))),
      m,
      color,
      pos,
      rot,
      size,
      ao,
    );
  }
  function box(m: T.Material, color: number, pos: XYZ, size: XYZ, r = 0, rot: XYZ = [0, 0, 0]) {
    put(r && !lite ? new RoundedBoxGeometry(...size, 1, r) : new T.BoxGeometry(...size), m, color, pos, rot);
  }
  function turn(m: T.Material, color: number, pos: XYZ, profile: Ring[], n = 36, ao = 0.24) {
    const g = new T.LatheGeometry(
      profile.map((p) => new T.Vector2(...p)),
      lite ? Math.min(n, 12) : n,
    );
    // Profile indices give nearly all texels to the bevels. Map the long
    // steamed-bamboo side by physical height, keeping its grain continuous.
    if (m === wood) {
      const min = Math.min(...profile.map((v) => v[1])),
        max = Math.max(...profile.map((v) => v[1]));
      const uv = g.getAttribute("uv"),
        p = g.getAttribute("position");
      for (let i = 0; i < p.count; i++) uv.setY(i, (p.getY(i) - min) / Math.max(0.001, max - min));
    }
    put(g, m, color, pos, undefined, undefined, ao);
  }
  function band(m: T.Material, color: number, pos: XYZ, r: number, wire: number, n = 40) {
    if (lite) return;
    put(new T.TorusGeometry(r, wire, 6, n), m, color, pos, [PI / 2, 0, 0]);
  }
  function stroke(m: T.Material, color: number, line: XYZ[], width: number, n = 8, sides = 6) {
    const path = new T.CatmullRomCurve3(line.map((p) => new T.Vector3(...p)));
    put(new T.TubeGeometry(path, lite ? 3 : n, width, lite ? 4 : sides), m, color, [0, 0, 0]);
  }
  function contact(x: number, y: number, z: number, rx: number, rz = rx) {
    if (lite) return;
    put(new T.PlaneGeometry(rx * 2, rz * 2), shade, 0x401906, [x, y + 0.002, z], [-PI / 2, 0, 0]);
  }
  function hoop(y: number, height: number, phase: number) {
    // Laminated bamboo with a narrow turned inner rim and two brass straps.
    const top = y + height;
    if (lite) {
      turn(
        wood,
        0xe2a155,
        [0, 0, 0],
        [
          [0.36, y],
          [0.386, y + 0.01],
          [0.386, top - 0.008],
          [0.35, top],
          [0.35, y + 0.02],
        ],
        16,
        0.34,
      );
      return;
    }
    turn(
      wood,
      0xefb669,
      [0, 0, 0],
      [
        [0.361, y + 0.004],
        [0.376, y],
        [0.383, y + 0.004],
        [0.386, y + 0.011],
        [0.386, top - 0.01],
        [0.383, top - 0.003],
        [0.378, top],
        [0.361, top],
        [0.357, top - 0.004],
        [0.356, top - 0.011],
        [0.356, y + 0.01],
        [0.361, y + 0.004],
      ],
      80,
      0.37,
    );
    band(matte, 0xa45f2c, [0, y + 0.012, 0], 0.386, 0.0031, 72);
    band(matte, 0xf3c77f, [0, top - 0.015, 0], 0.386, 0.003, 72);
    for (const a of [phase, phase + PI, phase - 1.9]) {
      at([Math.sin(a) * 0.387, y + height * 0.5, Math.cos(a) * 0.387], [0, a, 0], () => {
        box(brass, 0xd59a4f, [0, 0, 0], [0.041, height * 0.81, 0.006], 0.002);
        for (const d of [-1, 1])
          ball(brass, 0xf3ce85, [0, d * (height * 0.29), 0.004], [0.006, 0.006, 0.0035], undefined, 8);
      });
    }
  }
  function lid() {
    // Alternating flexible strands interlace in three dimensions, including
    // at the oblique viewing angle of the plate leaning on the left wall.
    const half = 0.344,
      pitch = 0.027,
      step = pitch / 2;
    turn(
      wood,
      0xd8944a,
      [0, 0, 0],
      [
        [0.001, -0.022],
        [0.358, -0.022],
        [0.358, 0.006],
        [0.001, 0.006],
      ],
      56,
    );
    if (!lite)
      for (let direction = 0; direction < 2; direction++) {
        at([0, 0, 0], [0, (direction * PI) / 2, 0], () => {
          for (let i = -12; i <= 12; i++) {
            const off = i * pitch;
            const ext = Math.sqrt(half * half - off * off);
            const p: number[] = [],
              uv: number[] = [],
              idx: number[] = [];
            const n = Math.ceil(ext / step);
            for (let s = -n; s <= n; s++) {
              const x = Math.min(ext, Math.max(-ext, s * step));
              const h = 0.014 + 0.0035 * Math.cos(PI * (x / pitch + i + direction));
              const start = p.length / 3;
              p.push(x, h, off - 0.0129, x, h, off + 0.0129);
              uv.push((x + 0.35) / 0.7, 0, (x + 0.35) / 0.7, 1);
              if (s !== -n) idx.push(start - 2, start - 1, start, start - 1, start + 1, start);
            }
            const g = new T.BufferGeometry();
            g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
            g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
            g.setIndex(idx);
            g.computeVertexNormals();
            put(g, petals, pick([0xefbd70, 0xf4cb86, 0xd89b4f, 0xe8ae60]), [0, 0, 0]);
          }
        });
      }
    hoop(-0.057, 0.096, -0.6);
    band(matte, 0xd49952, [0, 0.022, 0], 0.349, 0.011, 72);
    band(matte, 0xffd492, [0, 0.032, 0], 0.365, 0.004, 72);
  }
  function rabbit(x: number, y: number, z: number, angle: number, k: number, s: number) {
    at(
      [x, y, z],
      [-0.13, angle, 0],
      () => {
        const cream = pick([0xfff1d6, 0xfff4e1, 0xfff1d8]);
        // A plump, slightly flattened mantou. Keep the face on the upper
        // hemisphere and fan the ears out so the silhouette reads from afar.
        ball(dough, cream, [0, 0, 0], [0.113, 0.094, 0.107], undefined, 36, 0.64);
        for (const side of [-1, 1]) {
          const tilt = side * (0.18 + (k % 3) * 0.1);
          at([side * 0.036, 0.097, -0.009], [0.04, 0, -tilt], () => {
            ball(dough, cream, [0, 0, 0], [0.027, 0.061, 0.023], undefined, 20, 0.45);
            if (!lite) ball(matte, 0xf89c92, [0, 0.011, 0.018], [0.014, 0.036, 0.006], undefined, 12);
          });
          if (lite) continue;
          const ex = side * 0.041;
          if (k === 4 || (k === 5 && side < 0)) {
            const eyelid = (x: number, y: number): XYZ => [
              x,
              y,
              0.107 * Math.sqrt(1 - (x / 0.113) ** 2 - (y / 0.094) ** 2) + 0.0009,
            ];
            stroke(
              matte,
              0x472319,
              [eyelid(ex - 0.011, 0.022), eyelid(ex, 0.029), eyelid(ex + 0.011, 0.022)],
              0.0028,
              6,
            );
          } else {
            ball(glaze, 0x381c19, [ex, 0.025, 0.096], [0.009, 0.011, 0.0065], undefined, 12);
            ball(matte, 0xfffcf2, [ex - 0.002, 0.029, 0.102], [0.0028, 0.0027, 0.0016], undefined, 8);
          }
          ball(
            matte,
            0xf99080,
            [side * 0.062, 0.004, 0.089],
            [0.016, 0.007, 0.003],
            [0, side * 0.568, 0],
            12,
            0.05,
          );
          stroke(
            matte,
            0x6d3527,
            [
              [0, 0.012, 0.106],
              [side * 0.003, 0.008, 0.106],
              [side * 0.008, 0.007, 0.106],
              [side * 0.012, 0.011, 0.105],
            ],
            0.00145,
            6,
            5,
          );
        }
        if (!lite) ball(matte, 0xbd554c, [0, 0.017, 0.106], [0.006, 0.0043, 0.0032], undefined, 10);
      },
      s,
    );
  }
  at([-1.4, 1, 3], [0, 0, 0], () => {
    contact(0, 0, 0, 0.456);
    hoop(0.002, 0.151, -0.82);
    hoop(0.155, 0.167, -0.39);
    turn(
      wood,
      0xeabb77,
      [0, 0, 0],
      [
        [0.001, 0.221],
        [0.361, 0.23],
        [0.361, 0.241],
        [0.001, 0.241],
      ],
      64,
    );
    band(matte, 0x9d5b32, [0, 0.245, 0], 0.347, 0.003, 64);
    for (let j = 0; j < 6; j++) {
      const a = (TAU * j) / 6 - 0.32;
      const x = Math.sin(a) * 0.226,
        z = Math.cos(a) * 0.226;
      contact(x, 0.241, z, 0.121);
      rabbit(x, 0.321 + rnd() * 0.007, z, -0.55 + Math.sin(j * 5) * 0.38, j, 0.96 + rnd() * 0.044);
    }
    rabbit(0, 0.34, 0, -0.54, 6, 1.05);
  });
  at([-2.144, 1.387, 3.09], [1.29, -0.5, 0], lid);
  contact(-2.17, 1, 3.14, 0.19, 0.075);

  // Breakfast service. Celadon bands are separate geometry so that their
  // highlights follow the rim, even on the tiny stacked bowls.
  function bowl(x: number, y: number, z: number, filled: boolean) {
    at([x, y, z], [0, 0, 0], () => {
      turn(
        glaze,
        0xfff3d9,
        [0, 0, 0],
        [
          [0.001, 0.002],
          [0.059, 0.002],
          [0.061, 0.006],
          [0.062, 0.018],
          [0.083, 0.026],
          [0.108, 0.05],
          [0.13, 0.081],
          [0.142, 0.123],
          [0.141, 0.13],
          [0.134, 0.131],
          [0.131, 0.124],
          [0.109, 0.064],
          [0.071, 0.035],
          [0.001, 0.03],
        ],
        36,
        0.46,
      );
      band(glaze, 0x176775, [0, 0.124, 0], 0.14, 0.004);
      band(glaze, 0x348b8d, [0, 0.109, 0], 0.137, 0.002);
      band(glaze, 0x176775, [0, 0.012, 0], 0.061, 0.0019);
      if (filled && !lite) {
        turn(
          glaze,
          0xfbe2b8,
          [0, 0, 0],
          [
            [0.129, 0.105],
            [0.001, 0.104],
          ],
          36,
        );
        for (let j = 0; j < 12; j++) {
          const a = rnd() * TAU,
            r = 0.1 * Math.sqrt(rnd());
          box(
            matte,
            pick([0x598448, 0xe1924b, 0x719d46]),
            [Math.cos(a) * r, 0.106, Math.sin(a) * r],
            [0.014, 0.003, 0.009],
            0,
            [0, rnd() * TAU, 0],
          );
        }
        for (const s of [-1, 1])
          stroke(
            wood,
            0xa1572f,
            [
              [0.011 * s, 0.112, 0.145],
              [0.058 + 0.011 * s, 0.139, 0.008],
              [0.13 + 0.011 * s, 0.17, -0.147],
            ],
            0.005,
            3,
          );
      }
    });
  }
  at([1.275, 1, 3.164], [0, -0.63, 0], () => {
    contact(0, 0, 0, 0.14);
    bowl(0, 0, 0, true);
  });
  at([1.735, 1, 3.164], [0, 0, 0], () => {
    contact(0, 0, 0, 0.126);
    for (let i = 0; i < 4; i += lite ? 3 : 1) bowl(0, 0.044 * i, 0, false);
  });
  at([1.57, 1, 2.742], [0, 0.31, 0], () => {
    contact(0, 0, 0, 0.197);
    turn(
      glaze,
      0x32756c,
      [0, 0, 0],
      [
        [0.001, 0],
        [0.114, 0],
        [0.121, 0.024],
        [0.183, 0.06],
        [0.218, 0.118],
        [0.224, 0.172],
        [0.214, 0.22],
        [0.19, 0.26],
        [0.138, 0.291],
        [0.132, 0.309],
        [0.001, 0.309],
      ],
      48,
      0.53,
    );
    band(brass, 0xd5a364, [0, 0.295, 0], 0.139, 0.007);
    turn(
      glaze,
      0x498a78,
      [0, 0, 0],
      [
        [0.151, 0.307],
        [0.153, 0.32],
        [0.08, 0.345],
        [0.026, 0.347],
        [0.03, 0.371],
        [0.021, 0.384],
        [0.001, 0.384],
      ],
      32,
    );
    band(glaze, 0xafd1aa, [0, 0.044, 0], 0.16, 0.004);
    stroke(
      glaze,
      0x39796b,
      [
        [0.139, 0.253, 0],
        [0.293, 0.25, 0],
        [0.315, 0.149, 0],
        [0.236, 0.085, 0],
        [0.177, 0.08, 0],
      ],
      0.025,
      18,
      10,
    );
    stroke(
      glaze,
      0x42786a,
      [
        [-0.145, 0.108, 0],
        [-0.26, 0.145, 0],
        [-0.3, 0.246, 0],
        [-0.355, 0.27, 0],
      ],
      0.043,
      18,
      12,
    );
    ball(glaze, 0x173c3d, [-0.361, 0.274, 0], [0.014, 0.029, 0.033], [0, 0, -0.55]);
  });

  // Folded, pointed leaves with an explicit midrib and variegated edges.
  function leaf(base: XYZ, yaw: number, length: number, width: number, tilt: number, tone: number) {
    const p: number[] = [],
      uv: number[] = [],
      idx: number[] = [];
    for (let i = 0; i <= 5; i++) {
      const f = i / 5;
      const w = 0.0006 + width * Math.pow(Math.sin(f * PI), 0.77) * (1.25 - 0.52 * f);
      const y = length * (0.31 * Math.sin(f * PI) + 0.12 * f);
      for (let j = -1; j <= 1; j++) {
        p.push(w * j, y - Math.abs(j) * w * 0.31, length * f);
        uv.push((j + 1) * 0.5, f);
      }
      if (i > 0)
        for (let j = 0; j < 2; j++) {
          const a = (i - 1) * 3 + j;
          idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
        }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    put(g, petals, tone, base, [-tilt, yaw, 0]);
  }
  function flowers(x: number, y: number, z: number, scale: number, ceramic: number, count: number) {
    at(
      [x, y, z],
      [0, 0, 0],
      () => {
        if (lite) count = 5;
        contact(0, 0, 0, 0.283);
        turn(
          glaze,
          ceramic,
          [0, 0, 0],
          [
            [0.001, 0.002],
            [0.168, 0.002],
            [0.187, 0.025],
            [0.196, 0.066],
            [0.256, 0.134],
            [0.283, 0.234],
            [0.272, 0.354],
            [0.21, 0.443],
            [0.178, 0.458],
            [0.176, 0.49],
            [0.19, 0.502],
            [0.192, 0.524],
            [0.183, 0.533],
            [0.156, 0.529],
            [0.154, 0.49],
            [0.162, 0.453],
            [0.001, 0.422],
          ],
          36,
          0.5,
        );
        band(brass, 0xc88748, [0, 0.506, 0], 0.189, 0.009);
        band(glaze, 0xefd7ae, [0, 0.431, 0], 0.219, 0.005);
        band(glaze, 0xefd7ae, [0, 0.42, 0], 0.227, 0.0025);
        turn(
          matte,
          0x472b20,
          [0, 0, 0],
          [
            [0.153, 0.483],
            [0.001, 0.483],
          ],
          24,
        );
        for (let i = 0; i < count * 2; i++) {
          const a = i * 2.39996;
          leaf(
            [0.087 * Math.sin(a), 0.51 + rnd() * 0.12, 0.087 * Math.cos(a)],
            a,
            0.21 + rnd() * 0.2,
            0.038 + rnd() * 0.044,
            rnd() * 1.28 - 0.43,
            pick([0x2a6144, 0x4c8b49, 0x759848, 0x7ba14e, 0x376644]),
          );
        }
        for (let i = 0; i < count; i++) {
          const a = i * 2.39996,
            r = 0.36 * Math.sqrt((i + 0.6) / count);
          const py = 0.79 + rnd() * 0.28 - r * 0.39;
          const px = Math.sin(a) * r,
            pz = Math.cos(a) * r;
          const branch: XYZ = [px * 0.65, py * 0.73, pz * 0.65];
          stroke(matte, 0x50734a, [[px * 0.27, 0.49, pz * 0.27], branch, [px, py, pz]], 0.006, 5, 5);
          leaf(branch, a - 0.85, 0.18, 0.037, 0.32, 0x79983e);
          at(
            [px, py, pz],
            [0.48 + rnd() * 0.83, a, 0],
            () => {
              const color = pick([0xe57977, 0xffbbb4, 0xf5988a, 0xffe2ba, 0xffc0a7, 0xf7a9af]);
              if (lite) {
                ball(matte, color, [0, 0, 0], [0.09, 0.063, 0.09], undefined, 6);
                return;
              }
              for (let j = 0; j < 5; j++) {
                const theta = (j * TAU) / 5;
                ball(
                  matte,
                  color,
                  [0.04 * Math.sin(theta), 0.012, 0.04 * Math.cos(theta)],
                  [0.028, 0.011, 0.038],
                  [-0.32, theta, 0],
                  7,
                );
              }
              ball(matte, 0xeaac39, [0, 0.019, 0], [0.027, 0.018, 0.027], undefined, 8);
            },
            0.55 + rnd() * 0.54,
          );
        }
      },
      scale,
    );
  }
  flowers(2.187, 1, 2.953, 0.6, 0x668573, 13);
  flowers(2.765, 0.012, 3.4, 1.035, 0x4b7973, 17);
  flowers(lite ? -3.14 : -2.83, 0.012, lite ? 2.86 : 3.37, lite ? 0.92 : 1.05, 0x48817a, 17);

  const chalk = texture(512, 672, (c) => {
    c.fillStyle = "#1c3b36";
    c.fillRect(0, 0, 512, 672);
    for (let i = 0; i < (lite ? 700 : 14000); i++) {
      c.fillStyle = i % 2 ? "#ffefcc18" : "#0f231d22";
      c.fillRect(rnd() * 512, rnd() * 672, 1 + rnd() * 6, rnd() * 2);
    }
    c.strokeStyle = "#f1be78";
    c.lineWidth = 3;
    c.strokeRect(16, 16, 480, 640);
    c.lineCap = "round";
    c.lineJoin = "round";
    function line(points: number[][], color: string, weight: number) {
      c.strokeStyle = color;
      c.lineWidth = weight;
      c.beginPath();
      for (const [x, y] of points) c.lineTo(x, y);
      c.stroke();
    }
    const white = "#fff2d7";
    c.beginPath();
    c.moveTo(190, 141);
    c.quadraticCurveTo(151, 55, 205, 50);
    c.quadraticCurveTo(230, 49, 236, 104);
    c.lineTo(266, 104);
    c.quadraticCurveTo(279, 27, 308, 53);
    c.quadraticCurveTo(329, 68, 299, 123);
    c.bezierCurveTo(380, 218, 106, 215, 190, 141);
    c.strokeStyle = white;
    c.lineWidth = 8;
    c.stroke();
    for (const x of [223, 272]) {
      c.beginPath();
      c.arc(x, 143, 6, 0, TAU);
      c.fillStyle = white;
      c.fill();
    }
    line(
      [
        [233, 158],
        [242, 163],
        [249, 157],
        [257, 163],
        [265, 158],
      ],
      white,
      4,
    );
    line(
      [
        [102, 115],
        [150, 135],
      ],
      "#f1be78",
      6,
    );
    line(
      [
        [348, 135],
        [402, 111],
      ],
      "#f1be78",
      6,
    );
    c.textAlign = "center";
    c.fillStyle = "#ffd997";
    c.font = 'bold 72px "Noto Serif CJK SC","Songti SC",serif';
    c.fillText("今早现蒸", 256, 279);
    c.setLineDash([5, 11]);
    line(
      [
        [55, 311],
        [457, 311],
      ],
      white,
      3,
    );
    c.setLineDash([]);
    c.font = 'bold 55px "Noto Sans CJK SC","PingFang SC",sans-serif';
    for (const [i, label] of ["兔子包", "咸豆浆", "鲜肉包"].entries()) {
      c.fillStyle = white;
      c.textAlign = "left";
      c.fillText(label, 66, 398 + i * 96);
      c.fillStyle = "#ffd997";
      c.textAlign = "right";
      c.fillText(["3 元", "4 元", "2 元"][i], 447, 398 + i * 96);
    }
  });
  const board = surface("ChalkMenu", 0.91, { map: chalk });
  at(
    lite ? [-2.96, 0.009, 3.42] : [-2.195, 0.009, 3.956],
    [0, lite ? -0.24 : -0.33, 0],
    () => {
      contact(0, 0, 0, 0.52, 0.29);
      for (const side of [-1, 1]) {
        at([0, 0.556, side * 0.111], [-side * 0.19, 0, 0], () => {
          for (const sx of [-1, 1]) box(wood, 0xae6535, [sx * 0.348, 0, 0], [0.06, 1.118, 0.055], 0.008);
          for (const sy of [-1, 1]) box(wood, 0xd08c4f, [0, 0.043 + sy * 0.452, 0], [0.69, 0.058, 0.045], 0.006);
          box(matte, 0x1f3832, [0, 0.043, 0], [0.647, 0.864, 0.024]);
          if (side === 1) put(new T.PlaneGeometry(0.635, 0.838), board, 0xffffff, [0, 0.043, 0.013]);
          if (!lite)
            for (const sx of [-1, 1])
              for (const sy of [-1, 1])
                ball(
                  brass,
                  0xe0ae60,
                  [sx * 0.347, 0.043 + sy * 0.45, side * 0.03],
                  [0.009, 0.009, 0.006],
                  undefined,
                  8,
                );
        });
      }
      for (const sx of [-1, 1]) box(brass, 0xca9350, [sx * 0.226, 1.108, 0], [0.065, 0.011, 0.088], 0.004);
    },
    lite ? 0.84 : 1,
  );
  for (const [mat, shapes] of batches) {
    const geometry = mergeGeometries(shapes, false);
    for (const g of shapes) g.dispose();
    const mesh = new T.Mesh(geometry, mat);
    mesh.name = mat.name;
    mesh.castShadow = mesh.receiveShadow = mat !== shade;
    root.add(mesh);
  }
  return root;
}
