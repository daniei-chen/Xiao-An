import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const resDir = path.resolve(__dirname, '../apps/web/android/app/src/main/res');

// Pure-Node PNG encoder (RGBA8)
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const name = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([name, data])), 0);
  return Buffer.concat([len, name, data, crc]);
}
function encodePng(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 6 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}
function sdRoundRect(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - hw + r;
  const qy = Math.abs(py - cy) - hh + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}
function sdSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const h = clamp((pax * bax + pay * bay) / (bax * bax + bay * bay), 0, 1);
  return Math.hypot(pax - bax * h, pay - bay * h);
}
// 4-point Apple precision star SDF (sharp gleaming diamond-star)
function sdSpark4(px, py, cx, cy, r) {
  const dx = Math.abs(px - cx) / r;
  const dy = Math.abs(py - cy) / r;
  // Superellipse p=0.52 creates iconic Apple Intelligence / precision star silhouette
  const val = Math.pow(dx + 1e-6, 0.52) + Math.pow(dy + 1e-6, 0.52);
  return (val - 1.0) * r * 0.42;
}

function mixOver(dst, r, g, b, a) {
  const sa = clamp(a, 0, 1);
  if (sa <= 0) return;
  const da = dst[3];
  const outA = sa + da * (1 - sa);
  if (outA <= 0) return;
  dst[0] = (r * sa + dst[0] * da * (1 - sa)) / outA;
  dst[1] = (g * sa + dst[1] * da * (1 - sa)) / outA;
  dst[2] = (b * sa + dst[2] * da * (1 - sa)) / outA;
  dst[3] = outA;
}

// Evaluate one RGBA pixel at normalized (u, v) in [0, 1]
function sampleIcon(u, v, aa, shape) {
  const px = [0, 0, 0, 0];

  // 1. Background canvas (lush Cupertino Sapphire-Azure gradient + top specular bloom)
  if (shape !== 'foreground') {
    let mask = 1;
    if (shape === 'circle') {
      mask = 1 - smoothstep(-aa, aa, Math.hypot(u - 0.5, v - 0.5) - 0.47);
    } else if (shape === 'squircle') {
      mask = 1 - smoothstep(-aa, aa, sdRoundRect(u, v, 0.5, 0.5, 0.46, 0.46, 0.115));
    }
    if (mask > 0) {
      const t = clamp(u * 0.46 + v * 0.54, 0, 1);
      // #38ADFF -> #007AFF -> #0044CC
      let r, g, b;
      if (t < 0.5) {
        const k = t * 2;
        r = 56 + (0 - 56) * k;
        g = 173 + (122 - 173) * k;
        b = 255;
      } else {
        const k = (t - 0.5) * 2;
        r = 0;
        g = 122 + (68 - 122) * k;
        b = 255 + (204 - 255) * k;
      }
      // Subtle top-left satin highlight bloom
      const glowDist = Math.hypot((u - 0.3) * 1.1, (v - 0.22) * 1.1);
      const glow = Math.max(0, 1 - glowDist / 0.72);
      const g2 = glow * glow * 0.24;
      r = r + (255 - r) * g2;
      g = g + (255 - g) * g2;
      b = b + (255 - b) * g2;

      mixOver(px, r, g, b, mask);
    }
  }

  // Map coordinates into 108x108 icon grid
  const scale = shape === 'foreground' ? 0.96 : 1.14;
  const gx = 54 + ((u - 0.5) * 108) / scale;
  const gy = 54 + ((v - 0.5) * 108) / scale;
  const gaa = (aa * 108) / scale;

  // 2. Frosted Glass Answer Sheet Tile (rounded square x:26..76, y:30..80 -> center 51, 55, half 25)
  const dCardShadow = sdRoundRect(gx, gy, 51, 58, 25, 25, 11);
  if (dCardShadow < 7) {
    const sh = Math.exp(-Math.max(0, dCardShadow) * 0.42) * 0.16;
    mixOver(px, 0, 32, 110, sh);
  }

  const dCard = sdRoundRect(gx, gy, 51, 55, 25, 25, 11);
  const cardAlpha = 1 - smoothstep(-gaa, gaa, dCard);
  if (cardAlpha > 0) {
    // Diagonal frosted glass sheen
    const glassT = clamp(((gx - 26) + (gy - 30)) / 100, 0, 1);
    const fillOp = 0.34 - glassT * 0.18;
    mixOver(px, 255, 255, 255, cardAlpha * fillOp);
  }
  // Crisp glass rim border
  const rimAlpha = 1 - smoothstep(-gaa, gaa, Math.abs(dCard) - 0.65);
  if (rimAlpha > 0) {
    const topBias = clamp(1 - (gy - 30) / 50, 0.25, 1);
    mixOver(px, 255, 255, 255, rimAlpha * 0.55 * topBias);
  }

  // 3. Minimalist Frosted Indicator Bars inside Sheet (signaling Data / Speed Sheet)
  const dBar1 = sdRoundRect(gx, gy, 42.5, 43, 8.5, 2.3, 2.3);
  const aBar1 = (1 - smoothstep(-gaa, gaa, dBar1)) * 0.58;
  if (aBar1 > 0) mixOver(px, 255, 255, 255, aBar1);

  const dBar2 = sdRoundRect(gx, gy, 39.5, 51, 5.5, 2.1, 2.1);
  const aBar2 = (1 - smoothstep(-gaa, gaa, dBar2)) * 0.35;
  if (aBar2 > 0) mixOver(px, 255, 255, 255, aBar2);

  // 4. Sculptural Pure-White Rising Checkmark Ribbon (37,60 -> 48.5,71 -> 73,43.5)
  const dChk = Math.min(
    sdSegment(gx, gy, 37, 60, 48.5, 71),
    sdSegment(gx, gy, 48.5, 71, 73, 43.5)
  );
  // Soft depth shadow beneath checkmark
  const dChkSh = Math.min(
    sdSegment(gx, gy, 37, 63, 48.5, 74),
    sdSegment(gx, gy, 48.5, 74, 73, 46.5)
  );
  if (dChkSh < 11) {
    const s = Math.exp(-Math.max(0, dChkSh - 3.6) * 0.42) * 0.24;
    mixOver(px, 0, 38, 128, s);
  }
  const chkAlpha = 1 - smoothstep(-gaa, gaa, dChk - 4.1);
  if (chkAlpha > 0) {
    // Subtle satin highlight on top edge of ribbon
    mixOver(px, 255, 255, 255, chkAlpha);
  }

  // 5. Gleaming 4-Point Precision Spark at Upper Right (75.5, 32.5)
  const sparkGlowDist = Math.hypot(gx - 75.5, gy - 32.5);
  if (sparkGlowDist < 14) {
    const sg = Math.max(0, 1 - sparkGlowDist / 14);
    mixOver(px, 255, 255, 255, sg * sg * 0.28);
  }
  const dSpark = sdSpark4(gx, gy, 75.5, 32.5, 7.6);
  const sparkAlpha = 1 - smoothstep(-gaa, gaa, dSpark);
  if (sparkAlpha > 0) {
    mixOver(px, 255, 255, 255, sparkAlpha);
  }

  return px;
}

function renderIcon(size, shape) {
  const buf = Buffer.alloc(size * size * 4);
  const aa = 0.9 / size;
  const ss = size <= 192 ? 2 : 1; // 2x2 supersampling for silky razor edges

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const u = (x + (sx + 0.5) / ss) / size;
          const v = (y + (sy + 0.5) / ss) / size;
          const s = sampleIcon(u, v, aa, shape);
          r += s[0] * s[3];
          g += s[1] * s[3];
          b += s[2] * s[3];
          a += s[3];
        }
      }
      const n = ss * ss;
      const outA = a / n;
      const idx = (y * size + x) * 4;
      if (outA > 1e-4) {
        buf[idx] = Math.round(clamp(r / a, 0, 255));
        buf[idx + 1] = Math.round(clamp(g / a, 0, 255));
        buf[idx + 2] = Math.round(clamp(b / a, 0, 255));
        buf[idx + 3] = Math.round(clamp(outA * 255, 0, 255));
      }
    }
  }
  return encodePng(size, size, buf);
}

const mipmaps = [
  { dir: 'mipmap-mdpi', icon: 48, fg: 108 },
  { dir: 'mipmap-hdpi', icon: 72, fg: 162 },
  { dir: 'mipmap-xhdpi', icon: 96, fg: 216 },
  { dir: 'mipmap-xxhdpi', icon: 144, fg: 324 },
  { dir: 'mipmap-xxxhdpi', icon: 192, fg: 432 },
];

for (const m of mipmaps) {
  const dir = path.join(resDir, m.dir);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'ic_launcher.png'), renderIcon(m.icon, 'squircle'));
  fs.writeFileSync(path.join(dir, 'ic_launcher_round.png'), renderIcon(m.icon, 'circle'));
  fs.writeFileSync(path.join(dir, 'ic_launcher_foreground.png'), renderIcon(m.fg, 'foreground'));
}

// Keep a clean pure-white splash fallback PNG in case any legacy device references drawable/splash
const solidWhite = Buffer.alloc(16 * 16 * 4, 255);
const whitePng = encodePng(16, 16, solidWhite);
for (const rel of [
  'drawable/splash.png',
  'drawable-port-mdpi/splash.png',
  'drawable-port-hdpi/splash.png',
  'drawable-port-xhdpi/splash.png',
  'drawable-port-xxhdpi/splash.png',
  'drawable-port-xxxhdpi/splash.png',
  'drawable-land-mdpi/splash.png',
  'drawable-land-hdpi/splash.png',
  'drawable-land-xhdpi/splash.png',
  'drawable-land-xxhdpi/splash.png',
  'drawable-land-xxxhdpi/splash.png',
]) {
  const out = path.join(resDir, rel);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, whitePng);
}

console.log('Generated flagship Frosted-Glass Checkmark + Spark Apple/HyperOS Android icons!');
