import * as T from "three";

// Procedural 4-Band Architectural PBR Trim Sheet with inline S3TC/DXT5 (BC3) hardware block compression.
//   R, G : perturbation normal XY (128 = neutral)
//   B    : roughness / glaze sheen modulator
//   A    : cavity / seam / rivet / scallop AO
//   Band 0 (v 0.00..0.25) : East-Asian glazed ceramic roof tile scallops (筒瓦)
//   Band 1 (v 0.25..0.50) : Trapezoidal corrugated shipping container steel
//   Band 2 (v 0.50..0.75) : Board-formed architectural concrete & form-tie dimples
//   Band 3 (v 0.75..1.00) : Riveted naval hull steel plates & brushed patinated brass

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const clamp255 = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));

function hash2(x: number, y: number, seed: number) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  h = (h ^ (h >>> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function tileNoise(u: number, v: number, fx: number, fy: number, seed: number) {
  const x = u * fx;
  const y = v * fy;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const tx = x - ix;
  const ty = y - iy;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const x0 = ((ix % fx) + fx) % fx;
  const y0 = ((iy % fy) + fy) % fy;
  const x1 = (x0 + 1) % fx;
  const y1 = (y0 + 1) % fy;
  const n00 = hash2(x0, y0, seed);
  const n10 = hash2(x1, y0, seed);
  const n01 = hash2(x0, y1, seed);
  const n11 = hash2(x1, y1, seed);
  return (n00 * (1 - sx) + n10 * sx) * (1 - sy) + (n01 * (1 - sx) + n11 * sx) * sy;
}

function synthesizeTrimRGBA(N: number): Uint8Array {
  const data = new Uint8Array(N * N * 4);
  const bandH = N >> 2;
  const height = new Float32Array(N * bandH);
  const rough = new Float32Array(N * bandH);
  const ao = new Float32Array(N * bandH);

  for (let band = 0; band < 4; band++) {
    for (let ly = 0; ly < bandH; ly++) {
      const v = ly / bandH; // [0..1) inside this band
      const rowOff = ly * N;
      for (let x = 0; x < N; x++) {
        const u = x / N;
        const idx = rowOff + x;

        if (band === 0) {
          // Band 0: East-Asian glazed ceramic roof tile scallops (筒瓦 ridges + drip course overlaps)
          const cols = 16;
          const rows = 4;
          const cu = u * cols;
          const fu = cu - Math.floor(cu);
          const cv = v * rows;
          const fv = cv - Math.floor(cv);
          // Half-cylinder barrel ridge centered at fu = 0.5 with deep valley channels
          const ridge = Math.sqrt(Math.max(0, 1 - Math.pow((fu - 0.5) * 2.0, 2)));
          const drip = Math.pow(fv, 0.45);
          const glaze = tileNoise(u, v, 16, 16, 17);
          const lip = fv < 0.08 ? fv / 0.08 : 1.0;
          height[idx] = (0.15 + 0.72 * ridge) * (0.55 + 0.45 * drip) * lip;
          rough[idx] = clamp01(0.18 + 0.14 * (1 - ridge) + 0.10 * glaze);
          ao[idx] = clamp01(0.58 + 0.42 * Math.min(1, ridge * 0.9 + 0.22) * (0.72 + 0.28 * lip));
        } else if (band === 1) {
          // Band 1: Trapezoidal corrugated shipping container steel + panel seam & rivet line
          const ribs = 12;
          const p = (u * ribs) % 1;
          // Trapezoid wave: flat valley, slope up, flat crest, slope down
          let wave = 0;
          if (p < 0.20) wave = 0.0;
          else if (p < 0.34) wave = (p - 0.20) / 0.14;
          else if (p < 0.66) wave = 1.0;
          else if (p < 0.80) wave = 1.0 - (p - 0.66) / 0.14;
          else wave = 0.0;
          const micro = tileNoise(u, v, 32, 16, 41) * 0.06;
          const endFrame = v < 0.08 || v > 0.92 ? 0.88 : 1.0;
          const seam = v < 0.03 || v > 0.97 ? 0.35 : 1.0;
          height[idx] = (wave * 0.88 + micro) * endFrame * seam;
          rough[idx] = clamp01(0.42 + 0.16 * (1 - wave) + micro * 1.4);
          ao[idx] = clamp01((0.68 + 0.32 * wave) * (seam < 0.5 ? 0.62 : 1.0));
        } else if (band === 2) {
          // Band 2: Board-formed architectural concrete joints, form-tie dimples & rain streaks
          const pu = (u * 4) % 1;
          const pv = (v * 2) % 1;
          const jointU = Math.min(pu, 1 - pu) < 0.024 ? 0.0 : 1.0;
          const jointV = Math.min(pv, 1 - pv) < 0.035 ? 0.0 : 1.0;
          const form = jointU * jointV;
          // 2 form-tie holes per panel
          const d1 = Math.hypot((pu - 0.25) * 4, (pv - 0.5) * 2);
          const d2 = Math.hypot((pu - 0.75) * 4, (pv - 0.5) * 2);
          const tie = d1 < 0.12 || d2 < 0.12 ? Math.min(d1, d2) / 0.12 : 1.0;
          const streak = tileNoise(u, v * 0.35, 32, 8, 73);
          const pit = tileNoise(u, v, 64, 32, 89);
          height[idx] = (0.55 + (pit - 0.5) * 0.22 + (streak - 0.5) * 0.08) * (0.45 + 0.55 * form) * (0.35 + 0.65 * tie);
          rough[idx] = clamp01(0.76 + (pit - 0.5) * 0.18 + (1 - streak) * 0.08);
          ao[idx] = clamp01((0.62 + 0.38 * form) * (0.60 + 0.40 * tie) * (0.90 + 0.10 * streak));
        } else {
          // Band 3: Riveted naval hull steel plates & brushed patinated brass
          const pu = (u * 4) % 1;
          const pv = (v * 2) % 1;
          const plateId = Math.floor(u * 4) + Math.floor(v * 2) * 4;
          const plateBase = 0.45 + 0.12 * hash2(plateId, 3, 107);
          const seam = Math.min(pu, 1 - pu) < 0.025 || Math.min(pv, 1 - pv) < 0.04 ? 0.2 : 1.0;
          // Rivets near horizontal plate edges
          let rivet = 0;
          if (pv > 0.09 && pv < 0.19) {
            const rv = Math.hypot(((u * 32) % 1) - 0.5, (pv - 0.14) * 18);
            if (rv < 0.32) rivet = Math.sqrt(Math.max(0, 1 - (rv / 0.32) ** 2));
          } else if (pv > 0.81 && pv < 0.91) {
            const rv = Math.hypot(((u * 32) % 1) - 0.5, (pv - 0.86) * 18);
            if (rv < 0.32) rivet = Math.sqrt(Math.max(0, 1 - (rv / 0.32) ** 2));
          }
          const brush = tileNoise(u * 0.5, v * 4.0, 16, 64, 151);
          height[idx] = clamp01(plateBase * seam + rivet * 0.36 + (brush - 0.5) * 0.08);
          rough[idx] = clamp01(0.28 + 0.24 * brush + (seam < 0.5 ? 0.22 : 0));
          ao[idx] = clamp01((0.72 + 0.28 * seam) * (0.92 + 0.08 * brush) - (rivet > 0 && rivet < 0.35 ? 0.12 : 0));
        }
      }
    }

    const strength = band === 0 ? 7.5 : band === 1 ? 8.5 : band === 2 ? 4.2 : 5.4;
    const baseRow = band * bandH;
    for (let ly = 0; ly < bandH; ly++) {
      const ym = Math.max(0, ly - 1) * N;
      const yp = Math.min(bandH - 1, ly + 1) * N;
      const yc = ly * N;
      const gy = baseRow + ly;
      for (let x = 0; x < N; x++) {
        const xm = (x - 1 + N) % N;
        const xp = (x + 1) % N;
        const dx = (height[yc + xp] - height[yc + xm]) * strength;
        const dy = (height[yp + x] - height[ym + x]) * strength;
        const inv = 1 / Math.hypot(dx, dy, 1);
        const o = (gy * N + x) * 4;
        data[o] = clamp255(((-dx * inv) * 0.5 + 0.5) * 255);
        data[o + 1] = clamp255(((-dy * inv) * 0.5 + 0.5) * 255);
        data[o + 2] = clamp255(rough[yc + x] * 255);
        data[o + 3] = clamp255(ao[yc + x] * 255);
      }
    }
  }
  return data;
}

function downsampleRGBA(src: Uint8Array, w: number, h: number): { data: Uint8Array; w: number; h: number } {
  const nw = Math.max(1, w >> 1);
  const nh = Math.max(1, h >> 1);
  const dst = new Uint8Array(nw * nh * 4);
  for (let y = 0; y < nh; y++) {
    const sy = Math.min(h - 1, y * 2);
    const sy1 = Math.min(h - 1, sy + 1);
    for (let x = 0; x < nw; x++) {
      const sx = Math.min(w - 1, x * 2);
      const sx1 = Math.min(w - 1, sx + 1);
      const i00 = (sy * w + sx) * 4;
      const i10 = (sy * w + sx1) * 4;
      const i01 = (sy1 * w + sx) * 4;
      const i11 = (sy1 * w + sx1) * 4;
      const o = (y * nw + x) * 4;
      for (let c = 0; c < 4; c++) {
        dst[o + c] = (src[i00 + c] + src[i10 + c] + src[i01 + c] + src[i11 + c] + 2) >> 2;
      }
    }
  }
  return { data: dst, w: nw, h: nh };
}

const pack565 = (r: number, g: number, b: number) =>
  (((r * 31 + 127) / 255) | 0) << 11 |
  (((g * 63 + 127) / 255) | 0) << 5 |
  (((b * 31 + 127) / 255) | 0);

const unpack565 = (c: number): [number, number, number] => [
  (((c >> 11) & 31) * 255 + 15) / 31 | 0,
  (((c >> 5) & 63) * 255 + 31) / 63 | 0,
  ((c & 31) * 255 + 15) / 31 | 0,
];

// Fast DXT5 (BC3) 4x4 block compressor (16 bytes per 16 pixels = 4:1 VRAM compression).
function encodeDXT5(rgba: Uint8Array, w: number, h: number): Uint8Array {
  const bxCount = Math.max(1, (w + 3) >> 2);
  const byCount = Math.max(1, (h + 3) >> 2);
  const out = new Uint8Array(bxCount * byCount * 16);
  let outOff = 0;

  const br = new Uint8Array(16);
  const bg = new Uint8Array(16);
  const bb = new Uint8Array(16);
  const ba = new Uint8Array(16);

  for (let by = 0; by < byCount; by++) {
    for (let bx = 0; bx < bxCount; bx++) {
      let minR = 255, minG = 255, minB = 255, minA = 255;
      let maxR = 0, maxG = 0, maxB = 0, maxA = 0;
      for (let py = 0; py < 4; py++) {
        const y = Math.min(h - 1, by * 4 + py);
        for (let px = 0; px < 4; px++) {
          const x = Math.min(w - 1, bx * 4 + px);
          const o = (y * w + x) * 4;
          const k = py * 4 + px;
          const r = rgba[o], g = rgba[o + 1], b = rgba[o + 2], a = rgba[o + 3];
          br[k] = r; bg[k] = g; bb[k] = b; ba[k] = a;
          if (r < minR) minR = r; if (r > maxR) maxR = r;
          if (g < minG) minG = g; if (g > maxG) maxG = g;
          if (b < minB) minB = b; if (b > maxB) maxB = b;
          if (a < minA) minA = a; if (a > maxA) maxA = a;
        }
      }

      // Alpha block (bytes 0..7): 8-step ramp when maxA > minA
      out[outOff] = maxA;
      out[outOff + 1] = minA;
      let aBitsLo = 0;
      let aBitsHi = 0;
      if (maxA === minA) {
        out[outOff + 2] = 0; out[outOff + 3] = 0; out[outOff + 4] = 0;
        out[outOff + 5] = 0; out[outOff + 6] = 0; out[outOff + 7] = 0;
      } else {
        const pal = [
          maxA,
          minA,
          (6 * maxA + 1 * minA) / 7,
          (5 * maxA + 2 * minA) / 7,
          (4 * maxA + 3 * minA) / 7,
          (3 * maxA + 4 * minA) / 7,
          (2 * maxA + 5 * minA) / 7,
          (1 * maxA + 6 * minA) / 7,
        ];
        for (let k = 0; k < 16; k++) {
          const a = ba[k];
          let best = 0;
          let bestD = 9999;
          for (let i = 0; i < 8; i++) {
            const d = Math.abs(a - pal[i]);
            if (d < bestD) { bestD = d; best = i; }
          }
          const bitPos = k * 3;
          if (bitPos < 24) aBitsLo |= best << bitPos;
          else aBitsHi |= best << (bitPos - 24);
        }
        out[outOff + 2] = aBitsLo & 255;
        out[outOff + 3] = (aBitsLo >>> 8) & 255;
        out[outOff + 4] = (aBitsLo >>> 16) & 255;
        out[outOff + 5] = aBitsHi & 255;
        out[outOff + 6] = (aBitsHi >>> 8) & 255;
        out[outOff + 7] = (aBitsHi >>> 16) & 255;
      }

      // Color block (bytes 8..15): inset bounding-box RGB565 endpoints
      const insR = (maxR - minR) >> 4;
      const insG = (maxG - minG) >> 4;
      const insB = (maxB - minB) >> 4;
      let c0 = pack565(
        Math.min(255, maxR - insR),
        Math.min(255, maxG - insG),
        Math.min(255, maxB - insB),
      );
      let c1 = pack565(
        Math.max(0, minR + insR),
        Math.max(0, minG + insG),
        Math.max(0, minB + insB),
      );
      if (c0 < c1) {
        const tmp = c0; c0 = c1; c1 = tmp;
      } else if (c0 === c1) {
        // Keep 4-color mode non-degenerate without black slot
        if (c0 < 0xffff) c0++;
      }
      out[outOff + 8] = c0 & 255;
      out[outOff + 9] = (c0 >>> 8) & 255;
      out[outOff + 10] = c1 & 255;
      out[outOff + 11] = (c1 >>> 8) & 255;

      const p0 = unpack565(c0);
      const p1 = unpack565(c1);
      const cpal: [number, number, number][] = [
        p0,
        p1,
        [(2 * p0[0] + p1[0] + 1) / 3 | 0, (2 * p0[1] + p1[1] + 1) / 3 | 0, (2 * p0[2] + p1[2] + 1) / 3 | 0],
        [(p0[0] + 2 * p1[0] + 1) / 3 | 0, (p0[1] + 2 * p1[1] + 1) / 3 | 0, (p0[2] + 2 * p1[2] + 1) / 3 | 0],
      ];
      let cBits = 0;
      for (let k = 0; k < 16; k++) {
        const r = br[k], g = bg[k], b = bb[k];
        let best = 0;
        let bestD = 1e9;
        for (let i = 0; i < 4; i++) {
          const dr = r - cpal[i][0];
          const dg = g - cpal[i][1];
          const db = b - cpal[i][2];
          const d = dr * dr + dg * dg + db * db;
          if (d < bestD) { bestD = d; best = i; }
        }
        cBits |= best << (k * 2);
      }
      out[outOff + 12] = cBits & 255;
      out[outOff + 13] = (cBits >>> 8) & 255;
      out[outOff + 14] = (cBits >>> 16) & 255;
      out[outOff + 15] = (cBits >>> 24) & 255;

      outOff += 16;
    }
  }
  return out;
}

export function createPlaceholderTrim(): T.DataTexture {
  const px = new Uint8Array(4 * 4 * 4);
  for (let i = 0; i < 16; i++) {
    px[i * 4] = 128;
    px[i * 4 + 1] = 128;
    px[i * 4 + 2] = 128;
    px[i * 4 + 3] = 255;
  }
  const tex = new T.DataTexture(px, 4, 4, T.RGBAFormat, T.UnsignedByteType);
  tex.needsUpdate = true;
  return tex;
}

export function initArchTrimTexture(
  renderer: T.WebGLRenderer,
  isCoarseMobile = false,
): { texture: T.Texture; format: "DXT5_1024" | "RGBA8_512" } {
  const s3tc = !isCoarseMobile
    ? (renderer.extensions.get("WEBGL_compressed_texture_s3tc") as
        | { COMPRESSED_RGBA_S3TC_DXT5_EXT: number }
        | null)
    : null;

  if (s3tc && s3tc.COMPRESSED_RGBA_S3TC_DXT5_EXT) {
    let w = 1024;
    let h = 1024;
    let rgba = synthesizeTrimRGBA(w);
    const mipmaps: { data: Uint8Array; width: number; height: number }[] = [];
    while (w >= 1 && h >= 1) {
      mipmaps.push({
        data: encodeDXT5(rgba, w, h),
        width: w,
        height: h,
      });
      if (w === 1 && h === 1) break;
      const next = downsampleRGBA(rgba, w, h);
      rgba = next.data;
      w = next.w;
      h = next.h;
    }
    const tex = new T.CompressedTexture(
      mipmaps as unknown as ImageData[],
      1024,
      1024,
      s3tc.COMPRESSED_RGBA_S3TC_DXT5_EXT as T.CompressedPixelFormat,
    );
    tex.wrapS = T.RepeatWrapping;
    tex.wrapT = T.ClampToEdgeWrapping;
    tex.minFilter = T.LinearMipmapLinearFilter;
    tex.magFilter = T.LinearFilter;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    tex.colorSpace = T.NoColorSpace;
    tex.needsUpdate = true;
    return { texture: tex, format: "DXT5_1024" };
  }

  const rgba = synthesizeTrimRGBA(512);
  const tex = new T.DataTexture(rgba, 512, 512, T.RGBAFormat, T.UnsignedByteType);
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.ClampToEdgeWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  tex.colorSpace = T.NoColorSpace;
  tex.needsUpdate = true;
  return { texture: tex, format: "RGBA8_512" };
}
