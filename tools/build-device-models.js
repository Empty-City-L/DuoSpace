'use strict';

/**
 * 把 Google Play 支持的设备列表（UTF-16 CSV）压成
 * assets/device-models.json.gz：型号代码 -> 市场名。
 *
 * 用法：
 *   node tools/build-device-models.js <supported_devices.csv> [输出路径] [huawei_cn.md]
 *
 * CSV 来源：https://storage.googleapis.com/play_public/supported_devices.csv
 * 华为/鸿蒙补充：https://github.com/KHwang9883/MobileModels
 * （CC BY-NC-SA 4.0，仅用于非商业的个人项目）
 */

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const input = process.argv[2] || process.env.DEVICE_CSV;
const output = process.argv[3] || path.join(__dirname, '..', 'assets', 'device-models.json.gz');
const huaweiInput = process.argv[4] || process.env.HUAWEI_MD || '';

if (!input) {
  console.error('用法: node tools/build-device-models.js <supported_devices.csv> [out.json.gz] [huawei_cn.md]');
  process.exit(1);
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (char !== '\r') {
      field += char;
    }
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

const BRAND_CN = {
  xiaomi: '小米',
  redmi: '红米',
  poco: 'POCO',
  samsung: '三星',
  huawei: '华为',
  honor: '荣耀',
  oppo: 'OPPO',
  vivo: 'vivo',
  oneplus: '一加',
  realme: '真我',
  google: 'Google',
  motorola: '摩托罗拉',
  sony: '索尼',
  nokia: '诺基亚',
  meizu: '魅族',
  zte: '中兴',
  nubia: '努比亚',
  lenovo: '联想',
  asus: '华硕',
  tcl: 'TCL'
};

const PREFIXES = [
  [/^Xiaomi\b/i, '小米'],
  [/^Redmi\b/i, '红米'],
  [/^Samsung\b/i, '三星'],
  [/^HUAWEI\b/i, '华为'],
  [/^HONOR\b/i, '荣耀'],
  [/^OnePlus\b/i, '一加'],
  [/^realme\b/i, '真我'],
  [/^Sony\b/i, '索尼'],
  [/^Nokia\b/i, '诺基亚'],
  [/^Meizu\b/i, '魅族'],
  [/^ZTE\b/i, '中兴'],
  [/^nubia\b/i, '努比亚'],
  [/^Lenovo\b/i, '联想'],
  [/^ASUS\b/i, '华硕'],
  [/^Motorola\b/i, '摩托罗拉'],
  [/^Moto\b/i, '摩托罗拉']
];

function localize(brandRaw, marketingRaw) {
  let name = String(marketingRaw || '').replace(/\s+/g, ' ').trim();
  if (!name) return '';
  for (const [pattern, replacement] of PREFIXES) name = name.replace(pattern, replacement);
  if (/(小米|红米|三星|华为|荣耀|OPPO|vivo|一加|真我|Google|摩托罗拉|索尼|诺基亚|魅族|中兴|努比亚|联想|华硕|TCL|POCO)/.test(name)) {
    return name;
  }
  if (/^Galaxy\b/i.test(name)) return `三星 ${name}`;
  if (/^Pixel\b/i.test(name)) return `Google ${name}`;
  if (/^Xperia\b/i.test(name)) return `索尼 ${name}`;
  const brand = BRAND_CN[String(brandRaw || '').toLowerCase()] || String(brandRaw || '').trim();
  return brand ? `${brand} ${name}` : name;
}

function splitCodes(cell) {
  return String(cell || '')
    .split(/[,;/]/)
    .map((value) => value.trim())
    .filter(Boolean);
}

const raw = fs.readFileSync(input);
const text = raw.toString('utf16le').replace(/^\uFEFF/, '');
const rows = parseCsv(text);
const header = (rows.shift() || []).map((value) => value.trim());
const brandIndex = header.indexOf('Retail Branding');
const nameIndex = header.indexOf('Marketing Name');
const modelIndex = header.indexOf('Model');
if (brandIndex < 0 || nameIndex < 0 || modelIndex < 0) {
  throw new Error('表头不认识：' + header.join(','));
}

const map = {};
for (const row of rows) {
  const brand = row[brandIndex] || '';
  const marketing = row[nameIndex] || '';
  const modelCell = row[modelIndex] || '';
  if (!marketing.trim() || !modelCell.trim()) continue;
  if (/^(android|unknown|tablet)$/i.test(marketing.trim())) continue;
  if (!/\s/.test(marketing.trim()) && /^[A-Z0-9._-]{5,}$/i.test(marketing.trim())) continue;
  const display = localize(brand, marketing);
  if (!display) continue;
  for (const code of splitCodes(modelCell)) {
    const key = code.toUpperCase();
    if (!key || key.length > 60) continue;
    if (key === marketing.trim().toUpperCase()) continue;
    if (!map[key]) map[key] = display;
  }
}

let huaweiCount = 0;
if (huaweiInput) {
  const huaweiText = fs.readFileSync(huaweiInput, 'utf8');
  for (const rawLine of huaweiText.split(/\r?\n/)) {
    const line = rawLine.trim();
    const match = line.match(/^((?:`[^`]+`\s*)+):\s*(.+)$/);
    if (!match) continue;
    const codes = Array.from(match[1].matchAll(/`([^`]+)`/g)).map((item) => item[1].trim());
    let name = match[2].trim();
    if (!name) continue;
    name = name.replace(/^HUAWEI\s+/i, '华为 ').replace(/^HONOR\s+/i, '荣耀 ');
    for (const code of codes) {
      const key = code.toUpperCase().replace(/^(HUAWEI|HONOR)\s+/, '');
      if (!key || key.length > 60) continue;
      if (!map[key]) {
        huaweiCount += 1;
      }
      // 华为/鸿蒙表更贴近国内机型，覆盖同代码
      map[key] = name;
    }
  }
}

fs.mkdirSync(path.dirname(output), { recursive: true });
const json = JSON.stringify(map);
fs.writeFileSync(output, zlib.gzipSync(Buffer.from(json), { level: 9 }));

console.log('型号条目:', Object.keys(map).length, '（华为/鸿蒙补充', huaweiCount, '条）');
console.log('JSON 大小:', (Buffer.byteLength(json) / 1024 / 1024).toFixed(2), 'MB');
console.log('gzip 大小:', (fs.statSync(output).size / 1024).toFixed(1), 'KB');
console.log('样例 2410DPN6CC =>', map['2410DPN6CC'] || '(missing)');
console.log('样例 ALN-AL00 =>', map['ALN-AL00'] || '(missing)');
console.log('样例 NOH-AN00 =>', map['NOH-AN00'] || '(missing)');
console.log('输出:', output);
