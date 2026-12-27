'use strict';

/** 纪念日照片：点开查看 + 裁剪旋转编辑器的端到端测试（会创建一条测试数据并删除）。 */

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = process.env.BASE || 'http://127.0.0.1:4173';
const PORT = 9338;
const OUT = path.join(__dirname, 'shots');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let ws;
let seq = 0;
const pending = new Map();
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
const evaluate = async (expression, awaitPromise = false) => {
  const { result, exceptionDetails } = await send('Runtime.evaluate', {
    expression,
    awaitPromise,
    returnByValue: true
  });
  if (exceptionDetails) throw new Error(JSON.stringify(exceptionDetails));
  return result.value;
};
const waitFor = async (expr, timeout = 15000) => {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if (await evaluate(`!!(${expr})`)) return;
    await sleep(150);
  }
  throw new Error('超时: ' + expr);
};
const shot = async (name) => {
  await sleep(500);
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(OUT, name), Buffer.from(data, 'base64'));
  console.log('  ✓', name);
};

(async () => {
  const chrome = spawn(CHROME, [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    '--user-data-dir=' + path.join(__dirname, '.chrome-editor'),
    '--no-first-run',
    '--disable-gpu',
    '--hide-scrollbars',
    '--window-size=1440,1000',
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
    if (!ready) throw new Error('chrome 未启动');

    const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    const page = targets.find((t) => t.type === 'page');
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res) => ws.addEventListener('open', res, { once: true }));
    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && pending.has(msg.id)) {
        const p = pending.get(msg.id);
        pending.delete(msg.id);
        msg.error ? p.reject(new Error(msg.error.message)) : p.resolve(msg.result);
      }
    });

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });

    await send('Page.navigate', { url: BASE + '/#/dates' });
    await waitFor("document.querySelector('.auth-panel')");
    await evaluate(
      "fetch('/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'xiaoman',password:'love520'})}).then(r=>r.status)",
      true
    );
    await send('Page.navigate', { url: BASE + '/#/dates' });
    await send('Page.reload');
    await waitFor("document.querySelector('.date-grid')");

    // 1. 点照片查看
    await evaluate("document.querySelector('.date-card.has-photo .date-cover').click()");
    await waitFor("document.querySelector('.lightbox')");
    await sleep(600);
    const lightboxOk = await evaluate("document.querySelector('.lightbox img').naturalWidth > 0");
    console.log('lightbox image loaded:', lightboxOk);
    await shot('30-date-lightbox.png');
    await evaluate("document.querySelector('.lightbox-close').click()");

    // 2. 新建纪念日 + 选图进入编辑器
    await evaluate("document.querySelector('[data-act=\"add-date\"]').click()");
    await waitFor("document.querySelector('#date-form')");
    await evaluate(`(() => {
      const f = document.querySelector('#date-form');
      f.querySelector('[name=title]').value = '裁剪测试';
      f.querySelector('[name=date]').value = '2024-09-18';
      return 1;
    })()`);

    await evaluate(`(async () => {
      const dates = await (await fetch('/api/dates')).json();
      const withPhoto = dates.dates.find((d) => d.photoUrl);
      const blob = await (await fetch(withPhoto.photoUrl)).blob();
      const dt = new DataTransfer();
      dt.items.add(new File([blob], 'test.jpg', { type: 'image/jpeg' }));
      const input = document.querySelector('#date-file');
      input.files = dt.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      return 1;
    })()`, true);

    await waitFor("document.querySelector('.editor-modal')", 5000).catch(async () => {
      const dbg = await evaluate(`JSON.stringify({
        files: document.querySelector('#date-file') ? document.querySelector('#date-file').files.length : -1,
        toast: document.querySelector('#toast').textContent,
        editor: !!document.querySelector('.editor-modal'),
        backdrop: !!document.querySelector('.editor-backdrop'),
        preview: !!document.querySelector('#date-preview img')
      })`);
      console.log('debug:', dbg);
      throw new Error('editor not opened');
    });
    await sleep(500);
    await shot('31-editor.png');

    // 旋转 + 缩放
    await evaluate("document.querySelector('[data-rotate=\"1\"]').click()");
    await sleep(250);
    await evaluate(`(() => {
      const z = document.querySelector('.editor-zoom');
      z.value = '1.3';
      z.dispatchEvent(new Event('input', { bubbles: true }));
      return 1;
    })()`);
    await sleep(300);
    await shot('32-editor-rotated.png');

    await evaluate("document.querySelector('[data-editor-save]').click()");
    await waitFor("document.querySelector('#date-preview img')");
    await sleep(300);
    await shot('33-date-form-preview.png');

    await evaluate("document.querySelector('#date-form').requestSubmit()");
    await waitFor("[...document.querySelectorAll('.date-title')].some(el => el.textContent === '裁剪测试')");
    await sleep(700);
    console.log('created date card');
    await shot('34-new-date-card.png');

    const created = await evaluate(`(async () => {
      const data = await (await fetch('/api/dates')).json();
      const item = data.dates.find(d => d.title === '裁剪测试');
      const img = [...document.querySelectorAll('.date-card')].find(c => c.textContent.includes('裁剪测试')).querySelector('.date-cover img');
      return JSON.stringify({ id: item.id, photoUrl: item.photoUrl, loaded: img.naturalWidth > 0 });
    })()`, true);
    console.log('created:', created);

    // 清理
    await evaluate(`(async () => {
      const data = await (await fetch('/api/dates')).json();
      const item = data.dates.find(d => d.title === '裁剪测试');
      if (item) await fetch('/api/dates/' + item.id, { method: 'DELETE' });
      return 'cleaned';
    })()`, true);
    console.log('cleaned');
  } finally {
    try { ws && ws.close(); } catch { /* ignore */ }
    chrome.kill();
    await sleep(300);
    fs.rmSync(path.join(__dirname, '.chrome-editor'), { recursive: true, force: true });
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
