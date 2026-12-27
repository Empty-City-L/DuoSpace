// 从 design/splash-src.webp 重生成开屏插画与模糊底板。
// 依赖 sharp：npm i sharp，然后 node design/tools/build-splash.js
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const PROJ = path.resolve(__dirname, '../..');
const SRC = path.join(PROJ, 'design', 'splash-src.webp');
const OUT = path.join(__dirname, 'out');
const BASE = path.join(PROJ, 'app/src/main/res/drawable-nodpi');
// LaunchSplash 里 fillFrame 的分流阈值：>= 该比例铺满裁切，否则居中 + 模糊底
const TALL = 1.55;

(async () => {
  fs.mkdirSync(BASE, { recursive: true });
  fs.mkdirSync(OUT, { recursive: true });

  const full = await sharp(SRC).webp({ quality: 82 }).toBuffer();
  fs.writeFileSync(path.join(BASE, 'splash_cat_sunset.webp'), full);

  const meta = await sharp(SRC).metadata();
  const bw = 240, bh = Math.round(bw * meta.height / meta.width);
  const backdrop = await sharp(SRC).resize(bw, bh).blur(14).modulate({ brightness: 1.02, saturation: 1.12 })
    .webp({ quality: 60 }).toBuffer();
  fs.writeFileSync(path.join(BASE, 'splash_backdrop.webp'), backdrop);
  console.log('splash', bw + 'x' + bh, 'art', full.length, 'backdrop', backdrop.length);

  const mk = async (w, h, name) => {
    const tall = h / w >= TALL;
    const mode = tall ? 'cover' : 'contain';
    const main = await sharp(SRC).resize(w, h, { fit: mode }).png().toBuffer();
    if (mode === 'cover') return sharp(main).toFile(path.join(OUT, name));
    const bg = await sharp(backdrop).resize(w, h, { fit: 'cover' }).png().toBuffer();
    return sharp(bg).composite([{ input: main }]).toFile(path.join(OUT, name));
  };
  await mk(300, 670, 'adapt_phone20x9.png');
  await mk(300, 533, 'adapt_phone16x9.png');
  await mk(300, 375, 'adapt_tablet4x3.png');
  await mk(300, 134, 'adapt_landscape.png');
  console.log('previews ->', OUT);
})().catch(e => { console.error('ERR', e.stack); process.exit(1); });
