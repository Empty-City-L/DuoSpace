// 从 design/launcher-icon-src.webp 重生成三档自适应图标层。
// 依赖 sharp：npm i sharp，然后 node design/tools/build-icon.js
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const PROJ = path.resolve(__dirname, '../..');
const SRC = path.join(PROJ, 'design', 'launcher-icon-src.webp');
const OUT = path.join(__dirname, 'out');
const BX = { left: 90, top: 88, width: 1076, height: 1076 };
// framing solved against the 66dp safe circle: heart top inside it, disc fully covered
const S = 0.95, D = 0.78, OFF = 0.075;
const BUCKETS = { 'drawable-xhdpi': 216, 'drawable-xxhdpi': 324, 'drawable-xxxhdpi': 432 };

const svg = s => Buffer.from(s);
const disc = d => svg(`<svg xmlns="http://www.w3.org/2000/svg" width="${d}" height="${d}"><circle cx="${d / 2}" cy="${d / 2}" r="${d / 2}" fill="#fff"/></svg>`);

async function square(side, scale, off, extra) {
  const d = Math.round(side * scale);
  let p = sharp(SRC).extract(BX).resize(d, d, { fit: 'cover' });
  if (extra) p = p[extra.kind](...extra.args);
  const art = await p.toBuffer();
  const pad = Math.round(Math.max(side, d) + side * 2 * Math.abs(off) + 16);
  const placed = await sharp({ create: { width: pad, height: pad, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: art, left: Math.round((pad - d) / 2), top: Math.round((pad - d) / 2 + side * off) }])
    .png().toBuffer();
  const o = Math.round((pad - side) / 2);
  return sharp(placed).extract({ left: o, top: o, width: side, height: side });
}

// background layer: the artwork's own palette, out of focus, full bleed
async function background(size) {
  return (await square(size, 1.45, OFF, { kind: 'blur', args: [size * 0.11] })).png().toBuffer();
}

// foreground layer: the scene seen through a circular window
async function foreground(size) {
  const d = Math.round(size * D), o = Math.round((size - d) / 2);
  return (await square(size, S, OFF))
    .composite([{ input: disc(d), left: o, top: o, blend: 'dest-in' }])
    .png().toBuffer();
}

// monochrome layer: twin-cat + heart mark drawn on the same 108dp grid
const MONO = `<svg xmlns="http://www.w3.org/2000/svg" width="{S}" height="{S}" viewBox="0 0 108 108">
  <g fill="#000">
    <path d="M54 39C48.8 34.6 44 31.6 44 27.4 44 24.4 46.1 22.5 48.8 22.5 50.7 22.5 52.4 23.5 54 25.4 55.6 23.5 57.3 22.5 59.2 22.5 61.9 22.5 64 24.4 64 27.4 64 31.6 59.2 34.6 54 39Z"/>
    <path d="M29 62 A15 15 0 1 0 59 62 A15 15 0 1 0 29 62 Z"/>
    <path d="M31.5 52 L29.8 41.5 L41.5 47.2 Z"/>
    <path d="M56.5 52 L58.2 41.5 L46.5 47.2 Z"/>
    <path d="M52 64 A14 14 0 1 0 80 64 A14 14 0 1 0 52 64 Z"/>
    <path d="M54.5 55 L53 45.3 L64 50.4 Z"/>
    <path d="M77.5 55 L79 45.3 L68 50.4 Z"/>
  </g>
</svg>`;

async function monochrome(size) {
  return sharp({ create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: svg(MONO.replace(/{S}/g, String(size))) }]).png().toBuffer();
}

// sanity sheet: the two masks the launcher may apply + the themed layer
async function sheet() {
  const P = 432;
  const bg = await background(P), fg = await foreground(P), mono = await monochrome(P);
  const icon = await sharp(bg).composite([{ input: fg }]).png().toBuffer();
  const cd = Math.round(P * 66 / 108), co = Math.round((P - cd) / 2);
  const circleMask = await sharp({ create: { width: P, height: P, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: disc(cd), left: co, top: co }]).png().toBuffer();
  const asCircle = await sharp(icon).composite([{ input: circleMask, blend: 'dest-in' }]).png().toBuffer();
  const sq = svg(`<svg xmlns="http://www.w3.org/2000/svg" width="${P}" height="${P}"><rect width="${P}" height="${P}" rx="${P / 4}" ry="${P / 4}" fill="#fff"/></svg>`);
  const asSquircle = await sharp(icon).composite([{ input: sq, blend: 'dest-in' }]).png().toBuffer();
  const monoTint = await sharp({ create: { width: P, height: P, channels: 3, background: { r: 122, g: 170, b: 250 } } })
    .composite([{ input: mono }]).png().toBuffer();
  const items = [
    ['circle 66dp mask', asCircle], ['squircle mask', asSquircle],
    ['foreground layer', fg], ['mono (themed)', monoTint],
    ['48dp', await sharp(asSquircle).resize(48, 48).png().toBuffer()],
  ];
  const tile = 200, comps = [];
  for (let i = 0; i < items.length; i++) {
    comps.push({ input: await sharp(items[i][1]).flatten({ background: { r: 245, g: 245, b: 248 } }).resize(tile, tile).png().toBuffer(), left: 10 + i * (tile + 10), top: 30 });
    comps.push({ input: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="${tile}" height="24"><text x="0" y="18" font-family="monospace" font-size="15" fill="#fff">${items[i][0]}</text></svg>`), left: 10 + i * (tile + 10), top: 2 });
  }
  await sharp({ create: { width: items.length * (tile + 10) + 10, height: tile + 36, channels: 3, background: { r: 34, g: 34, b: 34 } } })
    .composite(comps).png().toFile(path.join(OUT, 'icon_sheet.png'));
}

(async () => {
  for (const [dir, size] of Object.entries(BUCKETS)) {
    const base = path.join(PROJ, 'app/src/main/res', dir);
    fs.mkdirSync(base, { recursive: true });
    fs.writeFileSync(path.join(base, 'ic_launcher_background.png'), await background(size));
    fs.writeFileSync(path.join(base, 'ic_launcher_foreground.png'), await foreground(size));
    fs.writeFileSync(path.join(base, 'ic_launcher_monochrome.png'), await monochrome(size));
    console.log('wrote', dir, size);
  }
  fs.mkdirSync(OUT, { recursive: true });
  await sheet();
  console.log('sheet ->', path.join(OUT, 'icon_sheet.png'));
})().catch(e => { console.error('ERR', e.stack); process.exit(1); });
