'use strict';

/** 纪念日照片原图回归：开启原图后跳过裁剪编辑器，存储字节应与原文件一致。
 *  自带隔离服务，直接运行：node tools/test-date-original.js
 */

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { startServer } = require('./test-utils');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 4196;
const CDP_PORT = 9362;
const OUT = path.join(__dirname, 'shots');
const PROFILE = path.join(__dirname, '.chrome-date-original');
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

async function waitFor(expression, timeout = 20000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    try {
      if (await evaluate(`!!(${expression})`)) return;
    } catch {
      /* navigation */
    }
    await sleep(150);
  }
  throw new Error('超时: ' + expression);
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  fs.rmSync(PROFILE, { recursive: true, force: true });
  const originalBytes = fs.statSync(PHOTO).size;
  const server = await startServer({ dataDir: 'data-test-date-original', port: PORT });

  const chrome = spawn(CHROME, [
    '--headless=new',
    `--remote-debugging-port=${CDP_PORT}`,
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
        ready = (await fetch(`http://127.0.0.1:${CDP_PORT}/json/version`)).ok;
      } catch {
        await sleep(200);
      }
    }
    if (!ready) throw new Error('chrome 未启动');

    const targets = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json();
    const page = targets.find((target) => target.type === 'page');
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((resolve) => ws.addEventListener('open', resolve, { once: true }));
    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && pending.has(msg.id)) {
        const job = pending.get(msg.id);
        pending.delete(msg.id);
        msg.error ? job.reject(new Error(msg.error.message)) : job.resolve(msg.result);
      }
    });

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Page.navigate', { url: server.base + '/' });
    await waitFor("document.querySelector('#auth-form')");

    const username = 'dateorig' + String(Date.now()).slice(-6);
    const status = await evaluate(`fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        username: ${JSON.stringify(username)},
        password: 'love52000',
        nickname: '原图纪念日',
        spaceName: '原图纪念日空间',
        startDate: '2026-01-01'
      })
    }).then(r => r.status)`, true);
    assert(status === 201, '注册测试账号失败');

    await send('Page.navigate', { url: `${server.base}/?t=${Date.now()}#/dates` });
    await waitFor("document.querySelector('[data-act=\"add-date\"]')");
    await evaluate("document.querySelector('[data-act=\"add-date\"]').click()");
    await waitFor("document.querySelector('#date-form')");

    await evaluate(`(() => {
      const toggle = document.querySelector('#date-original');
      toggle.checked = true;
      toggle.dispatchEvent(new Event('change', { bubbles: true }));
      return 1;
    })()`);

    const doc = await send('DOM.getDocument', { depth: -1 });
    const input = await send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '#date-file' });
    await send('DOM.setFileInputFiles', { nodeId: input.nodeId, files: [PHOTO] });
    await waitFor("document.querySelector('#date-preview img')");
    const label = await evaluate("document.querySelector('#date-drop small').textContent");
    assert(label.includes('原图已选好'), `纪念日原图状态不对：${label}`);
    await send('Emulation.setDeviceMetricsOverride', {
      width: 1200,
      height: 1100,
      deviceScaleFactor: 1,
      mobile: false
    });
    await sleep(600);
    const modalShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT, '67-date-original-modal.png'), Buffer.from(modalShot.data, 'base64'));

    const title = '原图纪念日' + String(Date.now()).slice(-5);
    await evaluate(`(() => {
      const form = document.querySelector('#date-form');
      form.querySelector('[name="title"]').value = ${JSON.stringify(title)};
      form.requestSubmit();
      return 1;
    })()`);
    await waitFor("!document.querySelector('#date-form')");

    const result = await evaluate(`fetch('/api/dates').then(r => r.json()).then(async (data) => {
      const item = data.dates.find((entry) => entry.title === ${JSON.stringify(title)});
      if (!item) return JSON.stringify({ found: false });
      const bytes = (await (await fetch(item.photoUrl)).arrayBuffer()).byteLength;
      return JSON.stringify({ found: true, id: item.id, bytes, photoUrl: item.photoUrl });
    })`, true);
    const parsed = JSON.parse(result);
    console.log('label:', label);
    console.log('stored:', parsed);
    assert(parsed.found, '没有找到纪念日照片');
    assert(parsed.bytes === originalBytes, `纪念日原图字节不一致（${parsed.bytes} vs ${originalBytes}）`);

    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT, '67-date-original.png'), Buffer.from(data, 'base64'));

    await evaluate(`fetch('/api/dates/${parsed.id}', { method: 'DELETE' }).then(() => 'deleted')`, true);
    console.log('ok');
  } finally {
    try { if (ws) ws.close(); } catch { /* ignore */ }
    chrome.kill();
    await server.stop();
    await sleep(500);
    fs.rmSync(PROFILE, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
