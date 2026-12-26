import * as T from "three";
import { cycle } from "./motion.ts";

// Clock hours, upper sky, diffuse power, key colour and power, water,
// window occupancy, golden glare, twilight, sea haze, sky radiance.
const keys = [
  [0, 0x668bd6, 0.51, 0x8fbfff, 0.77, 0x425582, 0.58, 0, 1, 0.08, 0.085],
  [2, 0x5878bc, 0.43, 0x87b7ff, 0.68, 0x384c77, 0.23, 0, 1, 0.14, 0.075],
  [4.75, 0x697bc2, 0.54, 0x7999dd, 0.37, 0x495c8a, 0.29, 0, 1, 0.31, 0.08],
  [5.5, 0x9b9ef4, 0.86, 0xffab8f, 0.72, 0x867ba8, 0.62, 0.24, 0.62, 0.62, 0.16],
  [6.25, 0xf2c2ba, 1.02, 0xff9a52, 3.12, 0xf2b898, 0.26, 0.82, 0.14, 0.78, 0.29],
  [
    7.5, 0xaed5ff, 1.18, 0xffd58f, 3.88, 0xfff0d0, 0.045, 0.26, 0.02, 0.28,
    0.37,
  ],
  [10, 0xc5e4ff, 1.42, 0xffedcf, 3.12, 0xedfffe, 0, 0.04, 0, 0.16, 0.43],
  [13, 0xc3e4ff, 1.58, 0xfff6e2, 3.29, 0xd5fcff, 0, 0, 0, 0.09, 0.48],
  [16.5, 0xffebdf, 1.29, 0xffc27d, 3.45, 0xffd8b3, 0.04, 0.43, 0, 0.19, 0.32],
  [
    18 + 1 / 3,
    0xd9c3ff,
    1.02,
    0xff9643,
    4.62,
    0xe89389,
    0.52,
    1,
    0.13,
    0.45,
    0.19,
  ],
  [
    18.75, 0xa4a3f4, 0.94, 0xff937b, 1.7, 0xa284aa, 0.83, 0.46, 0.45, 0.57,
    0.16,
  ],
  [19, 0x6f97f5, 0.90, 0xffab8a, 0.82, 0x526cb0, 0.98, 0.22, 0.72, 0.38, 0.15],
  [19.75, 0x6c92e9, 0.71, 0x9ecaff, 0.83, 0x475f96, 1, 0, 0.94, 0.24, 0.105],
  [22, 0x688ce1, 0.57, 0x85baff, 1.01, 0x405985, 0.87, 0, 1, 0.13, 0.09],
] as const;
export const quality = [
  {
    name: "节能",
    ratio: 1.22,
    pixels: 880000,
    mirror: 0.23,
    shadow: 768,
    interval: 0.22,
    ms: 28,
    samples: 0,
  },
  {
    name: "均衡",
    ratio: 1.72,
    pixels: 2050000,
    mirror: 0.38,
    shadow: 1536,
    interval: 0.1,
    ms: 14,
    samples: 0,
  },
  {
    name: "高画质",
    ratio: 2.25,
    pixels: 3300000,
    mirror: 0.54,
    shadow: 2048,
    interval: 0.065,
    ms: 0,
    samples: 2,
  },
  {
    name: "极致",
    ratio: 2.45,
    pixels: 3800000,
    mirror: 0.65,
    shadow: 2560,
    interval: 0.05,
    ms: 0,
    samples: 4,
  },
];
export const clockLabel = (hour: number) => {
  const m = cycle(Math.floor(hour * 60 + 0.00001), 1440);
  return [Math.floor(m / 60), m % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
};
export function daylight(hours: number) {
  const hour = cycle(hours, 24);
  let i = keys.length - 1;
  while (i > 0 && keys[i][0] > hour) i--;
  const a = keys[i],
    b = keys[(i + 1) % keys.length];
  const f = T.MathUtils.smoothstep(hour, a[0], b[0] || 24);
  const scalar = (idx: number) => T.MathUtils.lerp(a[idx], b[idx], f);
  const color = (idx: number) =>
    new T.Color(a[idx]).lerp(new T.Color(b[idx]), f);
  const arc = ((hour - 6) * Math.PI) / 12;
  const azimuth = arc - Math.PI / 2;
  const elevation =
    0.16 +
    1.06 * Math.max(0, Math.sin(arc)) ** 1.4 +
    0.56 * Math.max(0, -Math.sin(arc)) ** 1.5;
  const dir = new T.Vector3(
    Math.sin(azimuth) * Math.cos(elevation),
    Math.sin(elevation),
    Math.cos(azimuth) * Math.cos(elevation),
  );
  return {
    sky: color(1),
    strength: scalar(2),
    key: color(3),
    power: scalar(4),
    sea: color(5),
    lit: scalar(6),
    gold: scalar(7),
    night: scalar(8),
    mist: scalar(9),
    ibl: scalar(10),
    dir,
  };
}

// Offline procedural skies for 4 moods (dawn, noon, sunset, night),
// prefiltered once for physically tinted diffuse and glossy reflections.
function makeSkyEnv(
  pmrem: T.PMREMGenerator,
  zenith: number,
  horizon: number,
  ground: number,
  sunCol: number,
  sunAngle: number,
  sunLat: number,
  sunPower: number,
) {
  const w = 128,
    h = 64,
    rgba = new Uint16Array(w * h * 4);
  const cZen = new T.Color(zenith),
    cHor = new T.Color(horizon),
    cGnd = new T.Color(ground),
    cSun = new T.Color(sunCol),
    c = new T.Color();
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const latitude = Math.PI * ((j + 0.5) / h - 0.5),
        angle = (2 * Math.PI * i) / w;
      if (latitude >= 0)
        c.copy(cHor).lerp(cZen, T.MathUtils.smoothstep(latitude, 0, 1.15));
      else
        c.copy(cHor).lerp(cGnd, T.MathUtils.smoothstep(-latitude, 0, 0.85));
      const softbox =
        sunPower *
        Math.pow(
          Math.max(
            0,
            Math.cos(angle - sunAngle) * Math.cos(latitude - sunLat),
          ),
          20,
        );
      // Faint opposite sky rim for clean separation on silhouettes.
      const rim =
        0.35 *
        Math.pow(
          Math.max(
            0,
            Math.cos(angle - (sunAngle + Math.PI)) * Math.cos(latitude - 0.25),
          ),
          12,
        );
      c.r += cSun.r * softbox + cHor.r * rim;
      c.g += cSun.g * softbox + cHor.g * rim;
      c.b += cSun.b * softbox + cHor.b * rim;
      const idx = (j * w + i) * 4;
      [c.r, c.g, c.b, 1].forEach(
        (v, k) => (rgba[idx + k] = T.DataUtils.toHalfFloat(v)),
      );
    }
  const sky = new T.DataTexture(rgba, w, h, T.RGBAFormat, T.HalfFloatType);
  sky.mapping = T.EquirectangularReflectionMapping;
  sky.needsUpdate = true;
  const rt = pmrem.fromEquirectangular(sky);
  sky.dispose();
  return rt;
}
export function studioSky(renderer: T.WebGLRenderer, scene: T.Scene) {
  if (!renderer.extensions.has("EXT_color_buffer_float")) {
    const noop = (_hour: number) => {};
    return Object.assign(noop, { rebuild: () => {} });
  }
  const buildTargets = () => {
    const pmrem = new T.PMREMGenerator(renderer);
    const created = {
      dawn: makeSkyEnv(pmrem, 0x7b96de, 0xffbfa6, 0x4c4252, 0xffc690, 1.1, 0.28, 3.8),
      noon: makeSkyEnv(pmrem, 0x78b6f2, 0xffebd1, 0x5c625e, 0xfff4df, 2.8, 0.72, 4.0),
      sunset: makeSkyEnv(pmrem, 0x6f74be, 0xff9b5a, 0x423542, 0xff9e44, 4.4, 0.24, 5.2),
      night: makeSkyEnv(pmrem, 0x162b5a, 0x2f4d7a, 0x181c29, 0x9ec6ff, 0.6, 0.55, 2.2),
    };
    pmrem.dispose();
    return created;
  };
  let envs = buildTargets();
  let current: keyof typeof envs | "" = "";
  let lastHours = 7.5;
  const setSky = (hours: number) => {
    lastHours = hours;
    const h = cycle(hours, 24);
    const next: keyof typeof envs =
      h >= 5.25 && h < 7.25
        ? "dawn"
        : h >= 7.25 && h < 16.5
          ? "noon"
          : h >= 16.5 && h < 19.25
            ? "sunset"
            : "night";
    if (next !== current) {
      current = next;
      scene.environment = envs[next].texture;
    }
  };
  return Object.assign(setSky, {
    rebuild: () => {
      Object.values(envs).forEach((rt) => rt.dispose());
      envs = buildTargets();
      current = "";
      setSky(lastHours);
    },
  });
}
