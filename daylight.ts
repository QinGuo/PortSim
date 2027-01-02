import * as T from "three";
import { cycle } from "./motion.ts";

// Clock hours, upper sky, diffuse power, key colour and power, water,
// window occupancy, golden glare, twilight, sea haze, sky radiance.
const keys = [
  [0, 0x567bd0, 0.49, 0x8ab8ff, 0.75, 0x364978, 0.58, 0, 1, 0.11, 0.085],
  [2, 0x4b6db4, 0.42, 0x7eaeff, 0.66, 0x2e416c, 0.23, 0, 1, 0.16, 0.075],
  [4.75, 0x5f73be, 0.52, 0x7898e0, 0.36, 0x3f5282, 0.29, 0, 1, 0.35, 0.08],
  [5.5, 0x9390ee, 0.84, 0xff9f7a, 0.78, 0x8272a4, 0.62, 0.28, 0.62, 0.72, 0.165],
  [6.25, 0xf2b5aa, 0.99, 0xff8d44, 3.32, 0xf2ae8a, 0.26, 0.88, 0.14, 0.84, 0.295],
  [
    7.5, 0xa2ccff, 1.14, 0xffcc7a, 4.04, 0xfff0cc, 0.045, 0.32, 0.02, 0.32,
    0.375,
  ],
  [10, 0xbee0ff, 1.40, 0xffecd0, 3.16, 0xe8fffe, 0, 0.04, 0, 0.16, 0.435],
  [13, 0xbedeff, 1.56, 0xfff6e2, 3.32, 0xd0fbff, 0, 0, 0, 0.09, 0.48],
  [16.5, 0xffdfc8, 1.26, 0xffb868, 3.58, 0xffcfa4, 0.04, 0.48, 0, 0.22, 0.32],
  [
    18 + 1 / 3,
    0xc8b2f8,
    0.96,
    0xff8a34,
    4.86,
    0xf08c74,
    0.52,
    1,
    0.13,
    0.52,
    0.195,
  ],
  [
    18.75, 0x9390ee, 0.90, 0xff8468, 1.76, 0x9c7ca4, 0.83, 0.52, 0.45, 0.62,
    0.16,
  ],
  [19, 0x628cf2, 0.86, 0xffa07a, 0.84, 0x4560a8, 0.98, 0.25, 0.72, 0.42, 0.148],
  [19.75, 0x5c84e2, 0.68, 0x92c4ff, 0.80, 0x3a528c, 1, 0, 0.94, 0.26, 0.105],
  [22, 0x587cda, 0.55, 0x7ab2ff, 0.96, 0x344c7c, 0.87, 0, 1, 0.15, 0.09],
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
export const stormAtmosphereMix = (rain: number, closed = false): number => {
  const r = Number.isFinite(rain) ? Math.max(0, Math.min(1, rain)) : 0;
  return Math.max(r * 0.68, closed ? 1 : 0);
};
export function studioSky(renderer: T.WebGLRenderer, scene: T.Scene) {
  if (!renderer.extensions.has("EXT_color_buffer_float")) {
    const noop = (_hour: number) => {};
    return Object.assign(noop, { rebuild: () => {} });
  }
  const buildTargets = () => {
    const pmrem = new T.PMREMGenerator(renderer);
    const created = {
      dawn: makeSkyEnv(pmrem, 0x6f8be0, 0xffb392, 0x453b4e, 0xffbc78, 1.1, 0.26, 4.4),
      noon: makeSkyEnv(pmrem, 0x6aaef2, 0xffebd1, 0x565e5b, 0xfff5e2, 2.8, 0.72, 4.3),
      sunset: makeSkyEnv(pmrem, 0x5a62b8, 0xff8d48, 0x3b2c3d, 0xff9236, 4.4, 0.22, 5.8),
      night: makeSkyEnv(pmrem, 0x10224e, 0x264474, 0x141826, 0x90beff, 0.6, 0.55, 2.5),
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
