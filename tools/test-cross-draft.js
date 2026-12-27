'use strict';

/** 跨设备草稿：API 模拟设备 A 保存，浏览器（设备 B）恢复并发送。 */

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://127.0.0.1:4173';
const PORT = 9344;
const OUT = path.join(__dirname, 'shots');
const TEXT = '跨设备草稿：从电脑同步到手机的这句话。';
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
    try {
      if (await evaluate(`!!(${expr})`)) return;
    } catch {
      /* navigation */
    }
    await sleep(200);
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
  // 设备 A：直接用 API 存一份服务器草稿
  const login = await fetch(BASE + '/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'xiaoman', password: 'love520' })
  });
  const cookie = login.headers.getSetCookie()[0].split(';')[0];
  const saved = await (await fetch(BASE + '/api/draft', {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify({ content: TEXT, mood: '😊' })
  })).json();
  console.log('device A saved:', saved.draft.content.length, 'chars');

  const chrome = spawn(CHROME, [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    '--user-data-dir=' + path.join(__dirname, '.chrome-cross'),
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

    // 设备 B：全新浏览器
    await send('Page.navigate', { url: BASE + '/#/notes' });
    await waitFor("document.querySelector('#auth-form')");
    await evaluate(
      "fetch('/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'xiaoman',password:'love520'})}).then(r=>r.status)",
      true
    );
    await send('Page.navigate', { url: BASE + '/#/notes' });
    await send('Page.reload');
    await waitFor("document.querySelector('#note-input')");
    await sleep(700);

    const restored = await evaluate("document.querySelector('#note-input').value");
    const status = await evaluate("document.querySelector('#draft-status').textContent");
    console.log('device B restored:', restored === TEXT, '| status:', status);
    await shot('52-cross-draft.png');

    // 设备 B 发送
    await evaluate("document.querySelector('[data-act=\"send-note\"]').click()");
    await waitFor("[...document.querySelectorAll('.note-text')].some(el => el.textContent.includes('跨设备草稿'))");
    await sleep(500);
    const serverDraft = await (await fetch(BASE + '/api/draft', { headers: { cookie } })).json();
    console.log('server draft after send:', JSON.stringify(serverDraft.draft));

    // 刷新后不应再恢复
    await send('Page.reload');
    await waitFor("document.querySelector('#note-input')");
    await sleep(500);
    const afterReload = await evaluate("document.querySelector('#note-input').value");
    console.log('after reload empty:', afterReload === '');

    // 清理测试留言和草稿
    await evaluate(`(async () => {
      const data = await (await fetch('/api/notes')).json();
      const note = data.notes.find(n => n.content.includes('跨设备草稿'));
      if (note) await fetch('/api/notes/' + note.id, { method: 'DELETE' });
      await fetch('/api/draft', { method: 'DELETE' });
      return 'cleaned';
    })()`, true);
    console.log('cleaned');
  } finally {
    try { ws && ws.close(); } catch { /* ignore */ }
    chrome.kill();
    await sleep(300);
    fs.rmSync(path.join(__dirname, '.chrome-cross'), { recursive: true, force: true });
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
