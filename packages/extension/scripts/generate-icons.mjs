import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i += 1) {
  let c = i;
  for (let bit = 0; bit < 8; bit += 1) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBytes = Buffer.from(type, 'ascii');
  const lengthBytes = Buffer.alloc(4);
  lengthBytes.writeUInt32BE(data.length, 0);

  const crcInput = Buffer.concat([typeBytes, data]);
  const crcBytes = Buffer.alloc(4);
  crcBytes.writeUInt32BE(crc32(crcInput), 0);

  return Buffer.concat([lengthBytes, typeBytes, data, crcBytes]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter type None
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function blendOver(dst, r, g, b, a) {
  const alpha = clamp01(a);
  if (alpha <= 0) return;
  const outA = alpha + dst.a * (1 - alpha);
  if (outA <= 0) return;
  dst.r = (r * alpha + dst.r * dst.a * (1 - alpha)) / outA;
  dst.g = (g * alpha + dst.g * dst.a * (1 - alpha)) / outA;
  dst.b = (b * alpha + dst.b * dst.a * (1 - alpha)) / outA;
  dst.a = outA;
}

function roundedRectSdf(px, py, cx, cy, halfW, halfH, radius) {
  const qx = Math.abs(px - cx) - halfW + radius;
  const qy = Math.abs(py - cy) - halfH + radius;
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const inside = Math.min(Math.max(qx, qy), 0);
  return outside + inside - radius;
}

function segmentDistance(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const apx = px - ax;
  const apy = py - ay;
  const denom = abx * abx + aby * aby;
  const t = denom > 0 ? clamp01((apx * abx + apy * aby) / denom) : 0;
  return Math.hypot(px - (ax + abx * t), py - (ay + aby * t));
}

const SHIELD_HALF_POINTS = (() => {
  const pts = [
    [0.0, 0.175],
    [0.24, 0.215],
    [0.315, 0.24],
    [0.315, 0.44],
  ];
  const steps = 18;
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    // Cubic Bezier from (0.315, 0.44) to (0.0, 0.835)
    const p0x = 0.315;
    const p0y = 0.44;
    const p1x = 0.315;
    const p1y = 0.615;
    const p2x = 0.175;
    const p2y = 0.76;
    const p3x = 0.0;
    const p3y = 0.835;
    const mt = 1 - t;
    const x =
      mt * mt * mt * p0x +
      3 * mt * mt * t * p1x +
      3 * mt * t * t * p2x +
      t * t * t * p3x;
    const y =
      mt * mt * mt * p0y +
      3 * mt * mt * t * p1y +
      3 * mt * t * t * p2y +
      t * t * t * p3y;
    pts.push([x, y]);
  }
  return pts;
})();

const SHIELD_POLYGON = (() => {
  const right = SHIELD_HALF_POINTS.map(([dx, y]) => [0.5 + dx, y]);
  const left = SHIELD_HALF_POINTS.slice(1, -1)
    .reverse()
    .map(([dx, y]) => [0.5 - dx, y]);
  return right.concat(left);
})();

function shieldSdf(x, y) {
  let minDist = Infinity;
  let inside = false;
  const n = SHIELD_POLYGON.length;
  for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
    const [xi, yi] = SHIELD_POLYGON[i];
    const [xj, yj] = SHIELD_POLYGON[j];
    const dist = segmentDistance(x, y, xj, yj, xi, yi);
    if (dist < minDist) {
      minDist = dist;
    }
    const intersects =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersects) {
      inside = !inside;
    }
  }
  return inside ? -minDist : minDist;
}

function sampleCleanLensIcon(u, v) {
  const pixel = { r: 0, g: 0, b: 0, a: 0 };

  // 1. Dark-slate rounded squircle tile
  const tileDist = roundedRectSdf(u, v, 0.5, 0.5, 0.47, 0.47, 0.22);
  if (tileDist < 0.02) {
    const tileAlpha = clamp01((0.006 - tileDist) / 0.012);
    const diag = clamp01((u + v) * 0.5);
    const baseR = lerp(11, 20, diag);
    const baseG = lerp(18, 32, diag);
    const baseB = lerp(36, 62, diag);
    blendOver(pixel, baseR, baseG, baseB, tileAlpha);

    const glowDist = Math.hypot(u - 0.36, v - 0.32);
    const glow = clamp01(1 - glowDist / 0.54) * 0.34 * tileAlpha;
    blendOver(pixel, 16, 185, 129, glow);

    const glow2Dist = Math.hypot(u - 0.72, v - 0.72);
    const glow2 = clamp01(1 - glow2Dist / 0.48) * 0.28 * tileAlpha;
    blendOver(pixel, 99, 102, 241, glow2);

    const rimDist = Math.abs(tileDist + 0.012);
    const rimAlpha = clamp01((0.012 - rimDist) / 0.01) * 0.5 * tileAlpha;
    blendOver(pixel, 148, 163, 184, rimAlpha);
  }

  // 2. Crisp heraldic shield with emerald-to-indigo gradient border
  const sDist = shieldSdf(u, v);
  if (sDist < 0.04) {
    const shieldGrad = clamp01((u * 0.55 + v * 0.45 - 0.16) / 0.68);
    const borderR = lerp(16, 99, shieldGrad);
    const borderG = lerp(185, 102, shieldGrad);
    const borderB = lerp(129, 241, shieldGrad);

    const outerMask = clamp01((0.014 - sDist) / 0.012);
    blendOver(pixel, borderR, borderG, borderB, outerMask);

    const innerMask = clamp01((-0.036 - sDist) / 0.012);
    const innerR = lerp(14, 21, v);
    const innerG = lerp(25, 35, v);
    const innerB = lerp(44, 64, v);
    blendOver(pixel, innerR, innerG, innerB, innerMask * 0.96);

    const spec =
      clamp01(1 - Math.hypot(u - 0.39, v - 0.32) / 0.24) * 0.2 * innerMask;
    blendOver(pixel, 110, 231, 183, spec);
  }

  // 3. Magnifying lens (handle rendered underneath ring for seamless join)
  const lensCx = 0.465;
  const lensCy = 0.46;
  const lensR = 0.145;
  const ringHalf = 0.034;

  const handleDist = segmentDistance(u, v, 0.56, 0.555, 0.655, 0.65);
  const handleAlpha = clamp01((0.038 - handleDist) / 0.012);
  blendOver(pixel, 203, 213, 225, handleAlpha);

  const distCenter = Math.hypot(u - lensCx, v - lensCy);

  // Inner translucent lens glass
  const lensFill = clamp01((lensR - distCenter) / 0.012);
  blendOver(pixel, 12, 30, 44, lensFill * 0.92);
  blendOver(pixel, 16, 185, 129, lensFill * 0.24);

  // Crisp lens ring on top of handle
  const ringDist = Math.abs(distCenter - lensR);
  const ringAlpha = clamp01((ringHalf - ringDist) / 0.012);
  const ringGrad = clamp01((u - 0.3 + (v - 0.3)) * 0.9);
  blendOver(
    pixel,
    lerp(248, 167, ringGrad),
    lerp(250, 243, ringGrad),
    lerp(252, 208, ringGrad),
    ringAlpha
  );

  // Glowing emerald verification checkmark inside lens
  const c1 = segmentDistance(u, v, 0.405, 0.463, 0.452, 0.51);
  const c2 = segmentDistance(u, v, 0.452, 0.51, 0.532, 0.412);
  const checkDist = Math.min(c1, c2);
  const checkAlpha = clamp01((0.028 - checkDist) / 0.011);
  blendOver(pixel, 110, 231, 183, checkAlpha);

  return pixel;
}

function renderIcon(size) {
  const samples = size <= 32 ? 4 : 3;
  const rgba = Buffer.alloc(size * size * 4);

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;

      for (let sy = 0; sy < samples; sy += 1) {
        for (let sx = 0; sx < samples; sx += 1) {
          const u = (x + (sx + 0.5) / samples) / size;
          const v = (y + (sy + 0.5) / samples) / size;
          const p = sampleCleanLensIcon(u, v);
          r += p.r * p.a;
          g += p.g * p.a;
          b += p.b * p.a;
          a += p.a;
        }
      }

      const invCount = 1 / (samples * samples);
      const avgA = a * invCount;
      const offset = (y * size + x) * 4;
      if (avgA > 0) {
        rgba[offset] = Math.round(Math.min(255, r / a));
        rgba[offset + 1] = Math.round(Math.min(255, g / a));
        rgba[offset + 2] = Math.round(Math.min(255, b / a));
        rgba[offset + 3] = Math.round(Math.min(255, avgA * 255));
      }
    }
  }

  return encodePng(size, size, rgba);
}

export function generateIcons(targetDir) {
  mkdirSync(targetDir, { recursive: true });
  for (const size of [16, 48, 128]) {
    const png = renderIcon(size);
    writeFileSync(resolve(targetDir, `icon${size}.png`), png);
  }
}

const isDirectRun =
  process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  const __dirname = dirname(fileURLToPath(import.meta.url));
  generateIcons(resolve(__dirname, '..', 'icons'));
}
