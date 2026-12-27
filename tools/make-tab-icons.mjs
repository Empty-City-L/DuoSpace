import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const SIZE = 81;
const SS = 4;
const OUT = path.join(import.meta.dirname, '..', 'images');

const COLORS = {
  off: [185, 140, 161],
  on: [239, 61, 116]
};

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
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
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

const insideCircle = (x, y, cx, cy, r) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
const insideEllipse = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

function insideRoundRect(x, y, left, top, width, height, radius) {
  const right = left + width;
  const bottom = top + height;
  if (x < left || x > right || y < top || y > bottom) return false;
  const r = Math.min(radius, width / 2, height / 2);
  if (x >= left + r && x <= right - r) return true;
  if (y >= top + r && y <= bottom - r) return true;
  const cx = x < left + r ? left + r : right - r;
  const cy = y < top + r ? top + r : bottom - r;
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

function insidePolygon(x, y, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    const hit = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

function insideHeart(x, y) {
  const nx = (x - 40.5) / 27;
  const ny = (43 - y) / 27;
  return (nx * nx + ny * ny - 1) ** 3 - nx * nx * ny ** 3 <= 0;
}

const shapes = {
  home(x, y) {
    const roof = insidePolygon(x, y, [
      [40.5, 8],
      [74.5, 41],
      [6.5, 41]
    ]);
    const body = insideRoundRect(x, y, 17, 36, 47, 37, 7);
    return roof || body;
  },
  album(x, y) {
    if (!insideRoundRect(x, y, 10, 16, 61, 50, 11)) return false;
    if (insideCircle(x, y, 28, 31, 7)) return false;
    if (insidePolygon(x, y, [
      [16, 61],
      [32, 39],
      [43, 52],
      [51, 43],
      [67, 61]
    ])) return false;
    return true;
  },
  date(x, y) {
    const ringLeft = insideRoundRect(x, y, 22, 10, 8, 18, 4);
    const ringRight = insideRoundRect(x, y, 51, 10, 8, 18, 4);
    if (ringLeft || ringRight) return true;
    if (!insideRoundRect(x, y, 12, 19, 57, 52, 10)) return false;
    if (y >= 28 && y <= 33) return false;
    if (insideCircle(x, y, 27, 44, 3.4)) return false;
    if (insideCircle(x, y, 41, 44, 3.4)) return false;
    if (insideCircle(x, y, 55, 44, 3.4)) return false;
    if (insideCircle(x, y, 27, 57, 3.4)) return false;
    if (insideCircle(x, y, 41, 57, 3.4)) return false;
    return true;
  },
  heart(x, y) {
    return insideHeart(x, y);
  },
  me(x, y) {
    if (insideCircle(x, y, 40.5, 26.5, 13)) return true;
    if (y < 48 || y > 71) return false;
    return insideEllipse(x, y, 40.5, 71, 25, 23);
  }
};

function render(name, color) {
  const rgba = Buffer.alloc(SIZE * SIZE * 4);
  for (let py = 0; py < SIZE; py += 1) {
    for (let px = 0; px < SIZE; px += 1) {
      let hit = 0;
      for (let sy = 0; sy < SS; sy += 1) {
        for (let sx = 0; sx < SS; sx += 1) {
          if (shapes[name](px + (sx + 0.5) / SS, py + (sy + 0.5) / SS)) hit += 1;
        }
      }
      const alpha = Math.round((hit / (SS * SS)) * 255);
      const offset = (py * SIZE + px) * 4;
      rgba[offset] = color[0];
      rgba[offset + 1] = color[1];
      rgba[offset + 2] = color[2];
      rgba[offset + 3] = alpha;
    }
  }
  return encodePng(rgba, SIZE, SIZE);
}

// 线图标：沿形状边界画一圈，和 App 底栏的线性图标一致
const DIRS = Array.from({ length: 16 }, (_, index) => {
  const angle = (Math.PI * 2 * index) / 16;
  return [Math.cos(angle), Math.sin(angle)];
});
const LINE_RADIUS = 3.4;

function isEdge(name, x, y) {
  const inside = shapes[name](x, y);
  for (const [dx, dy] of DIRS) {
    if (shapes[name](x + dx * LINE_RADIUS, y + dy * LINE_RADIUS) !== inside) return true;
  }
  return false;
}

function renderLine(name, color) {
  const rgba = Buffer.alloc(SIZE * SIZE * 4);
  const SS_LINE = 3;
  for (let py = 0; py < SIZE; py += 1) {
    for (let px = 0; px < SIZE; px += 1) {
      let edgeHits = 0;
      for (let sy = 0; sy < SS_LINE; sy += 1) {
        for (let sx = 0; sx < SS_LINE; sx += 1) {
          if (isEdge(name, px + (sx + 0.5) / SS_LINE, py + (sy + 0.5) / SS_LINE)) {
            edgeHits += 1;
          }
        }
      }
      const alpha = Math.round((edgeHits / (SS_LINE * SS_LINE)) * 255);
      const offset = (py * SIZE + px) * 4;
      rgba[offset] = color[0];
      rgba[offset + 1] = color[1];
      rgba[offset + 2] = color[2];
      rgba[offset + 3] = alpha;
    }
  }
  return encodePng(rgba, SIZE, SIZE);
}

fs.mkdirSync(OUT, { recursive: true });
for (const name of Object.keys(shapes)) {
  fs.writeFileSync(path.join(OUT, `tab-${name}.png`), render(name, COLORS.off));
  fs.writeFileSync(path.join(OUT, `tab-${name}-on.png`), render(name, COLORS.on));
  fs.writeFileSync(path.join(OUT, `tab-${name}-line.png`), renderLine(name, COLORS.off));
  fs.writeFileSync(path.join(OUT, `tab-${name}-line-on.png`), renderLine(name, COLORS.on));
}
console.log('icons written to', OUT);
