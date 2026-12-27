import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const W = 240;
const H = 300;
const OUT = path.join(import.meta.dirname, '..', 'images');

let crcTable = null;
function crc32(buffer) {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
      let c = n;
      for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (const byte of buffer) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const out = Buffer.alloc(8 + data.length + 4);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), 8 + data.length);
  return out;
}

function encodePng(rgba, width, height) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

const lerp = (a, b, t) => a + (b - a) * t;

function insideHeart(x, y, cx, cy, size) {
  const nx = (x - cx) / size;
  const ny = (cy - y) / size;
  return (nx * nx + ny * ny - 1) ** 3 - nx * nx * ny ** 3 <= 0;
}

function render(top, bottom, blobColor, name) {
  const rgba = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y += 1) {
    const t = y / (H - 1);
    for (let x = 0; x < W; x += 1) {
      let r = lerp(top[0], bottom[0], t);
      let g = lerp(top[1], bottom[1], t);
      let b = lerp(top[2], bottom[2], t);

      const dx = (x - W * 0.72) / (W * 0.45);
      const dy = (y - H * 0.24) / (H * 0.36);
      const glow = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy));
      r = lerp(r, blobColor[0], glow * 0.55);
      g = lerp(g, blobColor[1], glow * 0.55);
      b = lerp(b, blobColor[2], glow * 0.55);

      if (insideHeart(x, y, W * 0.34, H * 0.62, 46)) {
        r = 255;
        g = 255;
        b = 255;
      }

      const offset = (y * W + x) * 4;
      rgba[offset] = Math.round(r);
      rgba[offset + 1] = Math.round(g);
      rgba[offset + 2] = Math.round(b);
      rgba[offset + 3] = 255;
    }
  }
  fs.writeFileSync(path.join(OUT, name), encodePng(rgba, W, H));
  console.log('wrote', name);
}

fs.mkdirSync(OUT, { recursive: true });
render([255, 183, 158], [255, 214, 226], [255, 236, 190], 'demo-photo-1.png');
render([186, 214, 255], [232, 214, 255], [255, 226, 240], 'demo-photo-2.png');
render([190, 236, 214], [255, 232, 240], [255, 240, 200], 'demo-photo-3.png');
