import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const assetsDir = path.resolve(import.meta.dirname, '../assets');
fs.mkdirSync(assetsDir, { recursive: true });

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function renderOrbitPng(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const cx = size / 2;
  const cy = size / 2;
  const cornerR = size * 0.22;

  const setPx = (x, y, r, g, b, a = 255) => {
    const rowStart = y * (size * 4 + 1) + 1;
    const idx = rowStart + x * 4;
    raw[idx] = r;
    raw[idx + 1] = g;
    raw[idx + 2] = b;
    raw[idx + 3] = a;
  };

  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filter type 0
    for (let x = 0; x < size; x++) {
      // Rounded square mask
      const dx = Math.max(0, Math.abs(x - cx) - (size / 2 - cornerR));
      const dy = Math.max(0, Math.abs(y - cy) - (size / 2 - cornerR));
      if (dx * dx + dy * dy > cornerR * cornerR) {
        setPx(x, y, 0, 0, 0, 0);
        continue;
      }

      // Base Orbit Dark #090E1A -> #151D30 subtle radial gradient
      const distCenter = Math.hypot(x - cx, y - cy) / (size * 0.5);
      const rBg = Math.round(21 - distCenter * 10);
      const gBg = Math.round(29 - distCenter * 13);
      const bBg = Math.round(48 - distCenter * 18);
      setPx(x, y, rBg, gBg, bBg, 255);

      const nx = (x - cx) / (size * 0.5);
      const ny = (y - cy) / (size * 0.5);

      // Orbit ring (tilted ellipse)
      const cos = Math.cos(-0.32);
      const sin = Math.sin(-0.32);
      const rx = nx * cos - ny * sin;
      const ry = nx * sin + ny * cos;
      const ringDist = Math.abs(Math.hypot(rx / 0.72, ry / 0.44) - 1.0);
      if (ringDist < 0.09) {
        setPx(x, y, 139, 92, 246, 235); // #8B5CF6 Orbit Violet
      }

      // Cloche dome arc
      const domeDist = Math.abs(Math.hypot(nx / 0.46, (ny - 0.14) / 0.46) - 1.0);
      if (ny <= 0.14 && domeDist < 0.11) {
        setPx(x, y, 248, 250, 252, 255); // #F8FAFC
      }

      // Cloche platter line
      if (Math.abs(ny - 0.22) < 0.055 && Math.abs(nx) < 0.55) {
        setPx(x, y, 248, 250, 252, 255);
      }

      // Cloche knob
      if (Math.hypot(nx, ny + 0.36) < 0.08) {
        setPx(x, y, 139, 92, 246, 255);
      }

      // Ember satellite dot (#FF7849)
      if (Math.hypot(nx - 0.54, ny + 0.28) < 0.11) {
        setPx(x, y, 255, 120, 73, 255);
      }
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const idat = zlib.deflateSync(raw, { level: 9 });

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function buildIcoFromPngs(pngBuffers, sizes) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // ICO
  header.writeUInt16LE(pngBuffers.length, 4);

  const entries = [];
  let offset = 6 + pngBuffers.length * 16;

  for (let i = 0; i < pngBuffers.length; i++) {
    const s = sizes[i];
    const buf = pngBuffers[i];
    const entry = Buffer.alloc(16);
    entry[0] = s >= 256 ? 0 : s;
    entry[1] = s >= 256 ? 0 : s;
    entry[2] = 0;
    entry[3] = 0;
    entry.writeUInt16LE(1, 4); // planes
    entry.writeUInt16LE(32, 6); // bpp
    entry.writeUInt32LE(buf.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += buf.length;
  }

  return Buffer.concat([header, ...entries, ...pngBuffers]);
}

const png256 = renderOrbitPng(256);
const png64 = renderOrbitPng(64);
const png32 = renderOrbitPng(32);
const png16 = renderOrbitPng(16);

fs.writeFileSync(path.join(assetsDir, 'icon.png'), png256);
fs.writeFileSync(path.join(assetsDir, 'tray-icon.png'), png32);
fs.writeFileSync(path.join(assetsDir, 'icon.ico'), buildIcoFromPngs([png256, png64, png32, png16], [256, 64, 32, 16]));
console.log('Generated Orbit OS provisional icons in', assetsDir);
