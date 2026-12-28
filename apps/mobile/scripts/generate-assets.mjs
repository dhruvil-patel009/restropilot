import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const assetsDir = path.resolve(import.meta.dirname, '..', 'assets');
fs.mkdirSync(assetsDir, { recursive: true });

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0;
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }

  const compressed = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function renderOrbitIcon(size, { transparentBg = false, monochrome = false } = {}) {
  const rgba = Buffer.alloc(size * size * 4);
  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * 0.34;
  const innerR = size * 0.25;
  const dotX = cx + size * 0.24;
  const dotY = cy - size * 0.24;
  const dotR = size * 0.085;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);
      const dDot = Math.hypot(x - dotX, y - dotY);

      let r = 9, g = 14, b = 26, a = transparentBg ? 0 : 255;

      if (!transparentBg) {
        // Subtle radial glow
        const glow = Math.max(0, 1 - dist / (size * 0.65));
        r = Math.round(9 + glow * 16);
        g = Math.round(14 + glow * 12);
        b = Math.round(26 + glow * 34);
      }

      // Orbit ring
      if (dist >= innerR && dist <= outerR) {
        if (monochrome) {
          r = 255; g = 255; b = 255; a = 255;
        } else {
          const t = (x + y) / (size * 2);
          r = Math.round(139 + t * (255 - 139));
          g = Math.round(92 + t * (120 - 92));
          b = Math.round(246 + t * (73 - 246));
          a = 255;
        }
      }

      // Center pilot diamond
      if (Math.abs(dx) + Math.abs(dy) <= size * 0.12) {
        if (monochrome) {
          r = 255; g = 255; b = 255; a = 255;
        } else {
          r = 248; g = 250; b = 252; a = 255;
        }
      }

      // Accent planet dot
      if (dDot <= dotR) {
        if (monochrome) {
          r = 255; g = 255; b = 255; a = 255;
        } else {
          r = 255; g = 120; b = 73; a = 255;
        }
      }

      rgba[idx] = r;
      rgba[idx + 1] = g;
      rgba[idx + 2] = b;
      rgba[idx + 3] = a;
    }
  }
  return encodePng(size, size, rgba);
}

fs.writeFileSync(path.join(assetsDir, 'icon.png'), renderOrbitIcon(512));
fs.writeFileSync(path.join(assetsDir, 'adaptive-icon.png'), renderOrbitIcon(512, { transparentBg: true }));
fs.writeFileSync(path.join(assetsDir, 'splash-icon.png'), renderOrbitIcon(512, { transparentBg: true }));
fs.writeFileSync(path.join(assetsDir, 'notification-icon.png'), renderOrbitIcon(96, { transparentBg: true, monochrome: true }));

console.log('Generated provisional Orbit OS mobile assets in', assetsDir);
