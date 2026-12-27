'use strict';

/** 相册「上传原图」回归：切到原图后上传，存储字节应与原文件一致。
 *  需要先启动隔离服务：PORT=4180 DATA_DIR=data-test node server.js
 */

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = process.env.BASE || 'http://127.0.0.1:4180';
const PORT = 9355;
const OUT = path.join(__dirname, 'shots');
const PROFILE = path.join(__dirname, '.chrome-upload-original');
const PHOTO = path.join(__dirname, 'seed-images', 'photo1.jpg');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let ws;
let seq = 0;
const pending = new Map();

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression, awaitPromise = false) {
  const { result, exceptionDetails } = await send('Runtime.evaluate', {
    expression,
    awaitPromise,
    returnByValue: true
  });
  if (exceptionDetails) throw new Error(JSON.stringify(exceptionDetails));
  return result.value;
}

async function waitFor(expression, timeout = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await evaluate(`!!(${expression})`)) return;
    await sleep(150);
  }
  throw new Error('timeout: ' + expression);
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  fs.rmSync(PROFILE, { recursive: true, force: true });
  const originalBytes = fs.statSync(PHOTO).size;

  const chrome = spawn(CHROME, [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${PROFILE}`,
    '--no-first-run',
    '--disable-gpu',
    '--hide-scrollbars',
    '--window-size=1200,900',
    'about:blank'
  ], { stdio: 'ignore' });

  try {
    let ready = false;
    for (let i = 0; i < 60 && !ready; i += 1) {
      try {
        ready = (await fetch(`http://127.0.0.1:${PORT}/json/version`)).ok;
      } catch {
        await sleep(200);
      }
    }
    if (!ready) throw new Error('chrome not started');

    const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    const page = targets.find((t) => t.type === 'page');
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res) => ws.addEventListener('open', res, { once: true }));
    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && pending.has(msg.id)) {
        const p = pending.get(msg.id);
        pending.delete(msg.id);
        msg.error ? p.reject(new Error(`${p.method}: ${msg.error.message}`)) : p.resolve(msg.result);
      }
    });

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Page.navigate', { url: BASE + '/' });
    await waitFor("document.querySelector('#auth-form')");

    const username = 'upload' + String(Date.now()).slice(-6);
    const status = await evaluate(`fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        username: ${JSON.stringify(username)},
        password: 'love520',
        nickname: '上传测试',
        spaceName: '上传测试空间',
        startDate: '2026-01-01',
        siteCode: ${JSON.stringify(process.env.SITE_CREATE_CODE || 'TESTCODE2')}
      })
    }).then(r => r.status)`, true);
    assert(status === 201, '注册测试账号失败');

    await send('Page.navigate', { url: BASE + '/#/album' });
    await sleep(300);
    await send('Page.reload');
    await waitFor("document.querySelector('.album-bar') || document.querySelector('.album-empty')");
    await evaluate("document.querySelector('[data-act=\"upload\"]').click()");
    await waitFor("document.querySelector('#upload-form')");

    const doc = await send('DOM.getDocument', { depth: -1 });
    const input = await send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '#photo-file' });
    await send('DOM.setFileInputFiles', { nodeId: input.nodeId, files: [PHOTO] });
    await waitFor("document.querySelector('#upload-submit') && !document.querySelector('#upload-submit').disabled");
    const compressedLabel = await evaluate("document.querySelector('#drop small').textContent");
    assert(compressedLabel.includes('已压缩'), '默认应压缩');

    await evaluate(`(() => {
      const input = document.querySelector('#upload-original');
      input.checked = true;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      return 1;
    })()`);
    await waitFor("document.querySelector('#drop small').textContent.includes('原图')");
    const originalLabel = await evaluate("document.querySelector('#drop small').textContent");
    assert((await evaluate("document.querySelector('#upload-submit').disabled")) === false, '原图状态不能提交');
    await sleep(400);
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT, '66-upload-original.png'), Buffer.from(data, 'base64'));

    const caption = '原图测试' + String(Date.now()).slice(-5);
    await evaluate(`(() => {
      const form = document.querySelector('#upload-form');
      form.querySelector('[name=caption]').value = ${JSON.stringify(caption)};
      form.requestSubmit();
      return 1;
    })()`);
    await waitFor("!document.querySelector('#upload-form')", 20000);
    await sleep(800);

    const uploaded = await evaluate(`fetch('/api/photos').then(r => r.json()).then(async (data) => {
      const photo = data.photos.find((item) => item.caption === ${JSON.stringify(caption)});
      if (!photo) return JSON.stringify({ found: false });
      const bytes = (await (await fetch(photo.url)).arrayBuffer()).byteLength;
      return JSON.stringify({ found: true, id: photo.id, bytes, url: photo.url });
    })`, true);
    console.log('compressed label:', compressedLabel);
    console.log('original label:', originalLabel);
    console.log('uploaded:', uploaded);
    const result = JSON.parse(uploaded);
    assert(result.found, '没有找到上传的照片');
    assert(result.bytes === originalBytes, `原图字节不一致（${result.bytes} vs ${originalBytes}）`);

    await evaluate(`fetch('/api/photos/${result.id}', { method: 'DELETE' }).then(() => 'deleted')`, true);
    console.log('ok');
  } finally {
    try { if (ws) ws.close(); } catch { /* ignore */ }
    chrome.kill();
    await sleep(1000);
    for (let i = 0; i < 5; i += 1) {
      try {
        fs.rmSync(PROFILE, { recursive: true, force: true });
        break;
      } catch {
        await sleep(500);
      }
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
