'use strict';

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function startServer({ dataDir, port, env = {} }) {
  const absolute = path.isAbsolute(dataDir) ? dataDir : path.join(ROOT, dataDir);
  fs.rmSync(absolute, { recursive: true, force: true });
  const child = spawn(process.execPath, ['server.js'], {
    cwd: ROOT,
    env: {
      ...process.env,
      PORT: String(port),
      HOST: '127.0.0.1',
      DATA_DIR: absolute,
      ...env
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let logs = '';
  child.stdout.on('data', (chunk) => {
    logs += chunk;
  });
  child.stderr.on('data', (chunk) => {
    logs += chunk;
  });

  const base = `http://127.0.0.1:${port}`;
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const response = await fetch(`${base}/api/auth/config`);
      if (response.ok) {
        ready = true;
        break;
      }
    } catch {
      /* still starting */
    }
    await sleep(100);
  }
  if (!ready) {
    child.kill();
    throw new Error(`测试服务未启动：\n${logs}`);
  }

  return {
    base,
    dataDir: absolute,
    logs: () => logs,
    async stop({ keepData = false } = {}) {
      child.kill();
      await Promise.race([
        new Promise((resolve) => child.once('exit', resolve)),
        sleep(2000)
      ]);
      if (!keepData) fs.rmSync(absolute, { recursive: true, force: true });
    }
  };
}

async function request(base, pathname, { method = 'GET', body, cookie, headers = {} } = {}) {
  const response = await fetch(base + pathname, {
    method,
    headers: {
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(cookie ? { cookie } : {}),
      ...headers
    },
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  const text = await response.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return {
    status: response.status,
    data,
    headers: response.headers,
    setCookie: response.headers.get('set-cookie') || ''
  };
}

function cookieFrom(response) {
  return String(response.setCookie || '').split(';')[0];
}

function base32Decode(text) {
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (const char of String(text || '').toUpperCase()) {
    const index = BASE32.indexOf(char);
    if (index < 0) continue;
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

function totp(secret, at = Date.now()) {
  const step = Math.floor(at / 30000);
  const message = Buffer.alloc(8);
  message.writeUInt32BE(step, 4);
  const digest = require('node:crypto').createHmac('sha1', base32Decode(secret)).update(message).digest();
  const offset = digest[digest.length - 1] & 15;
  const binary =
    ((digest[offset] & 127) << 24) |
    ((digest[offset + 1] & 255) << 16) |
    ((digest[offset + 2] & 255) << 8) |
    (digest[offset + 3] & 255);
  return String(binary % 1000000).padStart(6, '0');
}

const TINY_PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2ZQAAAABJRU5ErkJggg==';

function imageDataUrl(bytes = 67) {
  if (bytes === 67) return `data:image/png;base64,${TINY_PNG}`;
  return `data:image/png;base64,${Buffer.alloc(bytes, 7).toString('base64')}`;
}

module.exports = {
  ROOT,
  assert,
  startServer,
  request,
  cookieFrom,
  totp,
  imageDataUrl,
  TINY_PNG
};
