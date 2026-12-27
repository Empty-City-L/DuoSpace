'use strict';

/** 纪念日二次编辑 + 「已经过去」显示模式的测试（会改一条演示数据再改回）。 */

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = process.env.BASE || 'http://127.0.0.1:4173';
const PORT = 9339;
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
    '--user-data-dir=' + path.join(__dirname, '.chrome-edit'),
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

    const before = await evaluate(`(() => {
      const card = [...document.querySelectorAll('.date-card')].find(c => c.textContent.includes('我们的纪念日'));
      return card.querySelector('.date-value').innerText;
    })()`);
    console.log('before:', before.split('\n').join(' '));

    // 点卡片正文进入编辑
    await evaluate(`(() => {
      const card = [...document.querySelectorAll('.date-card')].find(c => c.textContent.includes('我们的纪念日'));
      card.querySelector('.date-body').click();
      return 1;
    })()`);
    await waitFor("document.querySelector('#date-form')");
    const prefilled = await evaluate(`JSON.stringify({
      title: document.querySelector('#date-form [name=title]').value,
      date: document.querySelector('#date-form [name=date]').value,
      mode: document.querySelector('.mode-option.active').dataset.mode,
      hasPhoto: !!document.querySelector('#date-preview img')
    })`);
    console.log('prefilled:', prefilled);

    await evaluate(`(() => {
      const f = document.querySelector('#date-form');
      f.querySelector('[name=title]').value = '我们的纪念日';
      document.querySelector('[data-mode="elapsed"]').click();
      f.requestSubmit();
      return 1;
    })()`);

    await waitFor("!document.querySelector('#date-form')");
    await waitFor("[...document.querySelectorAll('.date-card')].some(c => c.textContent.includes('我们的纪念日'))");
    await sleep(800);
    const after = await evaluate(`(() => {
      const card = [...document.querySelectorAll('.date-card')].find(c => c.textContent.includes('我们的纪念日'));
      return JSON.stringify({
        value: card.querySelector('.date-value').innerText,
        elapsed: card.querySelector('.date-elapsed') ? card.querySelector('.date-elapsed').innerText : ''
      });
    })()`);
    console.log('after:', after);
    await shot('35-date-elapsed.png');

    // 改回倒计时
    await evaluate(`(async () => {
      const data = await (await fetch('/api/dates')).json();
      const item = data.dates.find(d => d.title === '我们的纪念日');
      await fetch('/api/dates/' + item.id, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title: '我们的纪念日', countMode: 'countdown' })
      });
      return 'restored';
    })()`, true);
    console.log('restored');
  } finally {
    try { ws && ws.close(); } catch { /* ignore */ }
    chrome.kill();
    await sleep(300);
    fs.rmSync(path.join(__dirname, '.chrome-edit'), { recursive: true, force: true });
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
