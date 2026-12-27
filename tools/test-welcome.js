'use strict';

/** 专属启动页：信封 → 打开 → 邀请码 → 加入页预填。 */

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = process.env.BASE || 'http://127.0.0.1:4173';
const SLUG = process.env.SLUG || 'love-a8b6ef4d87';
const CODE = process.env.CODE || '8URYJC';
const PORT = 9347;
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
const metrics = (width, height, mobile) =>
  send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile
  });

(async () => {
  const chrome = spawn(CHROME, [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    '--user-data-dir=' + path.join(__dirname, '.chrome-welcome'),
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
    await metrics(1440, 1000, false);

    await send('Page.navigate', { url: `${BASE}/for/${SLUG}` });
    await waitFor("document.querySelector('#env-to').textContent.trim() === '媛媛'");
    await shot('56-welcome-envelope.png');

    await evaluate("document.querySelector('#envelope').click()");
    await waitFor("!document.querySelector('#letter').hidden");
    await sleep(900);
    const info = await evaluate(`JSON.stringify({
      to: document.querySelector('#to').textContent,
      days: document.querySelector('#days').textContent,
      code: document.querySelector('#code').textContent,
      href: document.querySelector('#enter').getAttribute('href')
    })`);
    console.log('letter:', info);
    await shot('57-welcome-letter.png');

    // 手机
    await metrics(390, 1000, true);
    await send('Page.navigate', { url: `${BASE}/for/${SLUG}` });
    await waitFor("document.querySelector('#env-to').textContent.trim() === '媛媛'");
    await shot('58-welcome-mobile.png');
    await evaluate("document.querySelector('#envelope').click()");
    await waitFor("!document.querySelector('#letter').hidden");
    await sleep(900);
    await shot('59-welcome-mobile-letter.png');

    // 加入页预填
    await metrics(1440, 1000, false);
    await send('Page.navigate', { url: `${BASE}/#/${'join'}?code=${CODE}` });
    await waitFor("document.querySelector('#auth-form')");
    const prefilled = await evaluate("document.querySelector('[name=inviteCode]').value");
    console.log('join prefilled:', prefilled, prefilled === CODE);
    await shot('60-join-prefilled.png');

    // 错误链接
    await send('Page.navigate', { url: `${BASE}/for/not-a-real-letter` });
    await waitFor("!document.querySelector('#error').hidden");
    console.log('bad link: error shown');
  } finally {
    try { ws && ws.close(); } catch { /* ignore */ }
    chrome.kill();
    await sleep(300);
    fs.rmSync(path.join(__dirname, '.chrome-welcome'), { recursive: true, force: true });
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
