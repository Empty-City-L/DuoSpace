'use strict';

/** 设置页专属邀请页：卡片、编辑弹窗、保存、邀请码链接。 */

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = process.env.BASE || 'http://127.0.0.1:4173';
const CODE = process.env.CODE || '8URYJC';
const PORT = 9348;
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
  await sleep(600);
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(OUT, name), Buffer.from(data, 'base64'));
  console.log('  ✓', name);
};

(async () => {
  const chrome = spawn(CHROME, [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    '--user-data-dir=' + path.join(__dirname, '.chrome-welcome-settings'),
    '--no-first-run',
    '--disable-gpu',
    '--hide-scrollbars',
    '--window-size=1440,1100',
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
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });

    await send('Page.navigate', { url: BASE + '/' });
    await waitFor("document.querySelector('#auth-form')");
    await evaluate(
      "fetch('/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'xiaoman',password:'love520'})}).then(r=>r.status)",
      true
    );
    await send('Page.navigate', { url: BASE + '/#/settings' });
    await send('Page.reload');
    await waitFor("document.querySelector('#welcome-page-url')");
    await waitFor("document.querySelector('#welcome-page-url').textContent.includes('/for/')");
    await sleep(600);

    const card = await evaluate(`JSON.stringify({
      title: document.querySelector('#welcome-page-title').textContent,
      url: document.querySelector('#welcome-page-url').textContent
    })`);
    console.log('card:', card);
    await shot('62-settings-welcome.png');

    await evaluate("document.querySelector('[data-act=\"edit-welcome-page\"]').click()");
    await waitFor("document.querySelector('#welcome-page-form')");
    await sleep(400);
    const form = await evaluate(`JSON.stringify({
      to: document.querySelector('#welcome-page-form [name=to]').value,
      from: document.querySelector('#welcome-page-form [name=from]').value,
      title: document.querySelector('#welcome-page-form [name=title]').value
    })`);
    console.log('form:', form);
    await shot('63-welcome-editor.png');

    await evaluate(`(() => {
      const f = document.querySelector('#welcome-page-form');
      f.querySelector('[name=to]').value = '媛媛';
      f.querySelector('[name=from]').value = '小罗';
      f.querySelector('[name=message]').value = '这里是我们两个人的小宇宙：在一起的天数、看过的日落、没说出口的小情绪，和最想一起完成的 100 件小事。\\n推开门，就到家了。';
      f.requestSubmit();
      return 1;
    })()`);
    await waitFor("!document.querySelector('#welcome-page-form')");
    await sleep(500);
    console.log('saved toast:', await evaluate("document.querySelector('#toast').textContent"));

    await send('Page.navigate', { url: `${BASE}/for/${CODE}` });
    await waitFor("document.querySelector('#env-to').textContent.trim() === '媛媛'");
    await shot('64-welcome-invite-code.png');
  } finally {
    try { ws && ws.close(); } catch { /* ignore */ }
    chrome.kill();
    await sleep(300);
    fs.rmSync(path.join(__dirname, '.chrome-welcome-settings'), { recursive: true, force: true });
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
