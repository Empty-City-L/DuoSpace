'use strict';

/** 记住账号密码：登录后保存、清会话后回填、切换账号清除。 */

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = process.env.BASE || 'http://127.0.0.1:4173';
const PORT = 9345;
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
  await sleep(500);
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(OUT, name), Buffer.from(data, 'base64'));
  console.log('  ✓', name);
};

(async () => {
  const chrome = spawn(CHROME, [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    '--user-data-dir=' + path.join(__dirname, '.chrome-loginmem'),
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
    await send('Network.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });

    await send('Page.navigate', { url: BASE + '/' });
    await waitFor("document.querySelector('#auth-form')");

    await evaluate(`(() => {
      const f = document.querySelector('#auth-form');
      f.querySelector('[name=username]').value = 'xiaoman';
      f.querySelector('[name=password]').value = 'love520';
      f.querySelector('[name=remember]').checked = true;
      f.requestSubmit();
      return 1;
    })()`);
    await waitFor("document.querySelector('#day-num')");
    await sleep(800);

    const saved = await evaluate(`JSON.stringify({
      user: localStorage.getItem('cs_last_username'),
      blob: (localStorage.getItem('cs_saved_login_v1') || '').length,
      plain: (localStorage.getItem('cs_saved_login_v1') || '').includes('love520')
    })`);
    console.log('saved:', saved);

    // 模拟会话过期：清 cookie + 清自动登录 token，保留记住的账号密码
    await send('Network.clearBrowserCookies');
    await evaluate("localStorage.removeItem('cs_remember_token')");
    await send('Page.reload');
    await waitFor("document.querySelector('#auth-form')");
    await sleep(700);

    const filled = await evaluate(`JSON.stringify({
      user: document.querySelector('[name=username]').value,
      pass: document.querySelector('[name=password]').value,
      hint: (document.querySelector('.saved-login-hint') || {}).textContent || ''
    })`);
    console.log('filled:', filled);
    await shot('53-login-saved.png');

    await evaluate("document.querySelector('[data-act=\"toggle-password\"]').click()");
    const type = await evaluate("document.querySelector('[name=password]').type");
    console.log('password type after toggle:', type);
    await shot('54-password-visible.png');

    await evaluate("document.querySelector('[data-act=\"forget-login\"]').click()");
    await sleep(500);
    const cleared = await evaluate(`JSON.stringify({
      user: document.querySelector('[name=username]').value,
      pass: document.querySelector('[name=password]').value,
      savedUser: localStorage.getItem('cs_last_username'),
      savedBlob: localStorage.getItem('cs_saved_login_v1')
    })`);
    console.log('cleared:', cleared);
  } finally {
    try { ws && ws.close(); } catch { /* ignore */ }
    chrome.kill();
    await sleep(300);
    fs.rmSync(path.join(__dirname, '.chrome-loginmem'), { recursive: true, force: true });
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
