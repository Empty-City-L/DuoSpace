'use strict';

/** 全新账号、无草稿时留言页必须能打开（回归 null draft 崩溃）。
 *  需要先启动隔离服务：PORT=4180 DATA_DIR=data-test node server.js
 */

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = process.env.BASE || 'http://127.0.0.1:4180';
const PORT = 9339;
const OUT = path.join(__dirname, 'shots');
const PROFILE = path.join(__dirname, '.chrome-notes-fresh');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let ws;
let seq = 0;
const pending = new Map();
const errors = [];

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

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  fs.rmSync(PROFILE, { recursive: true, force: true });

  const chrome = spawn(CHROME, [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${PROFILE}`,
    '--no-first-run',
    '--disable-gpu',
    '--hide-scrollbars',
    '--window-size=1200,1000',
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
      if (msg.method === 'Runtime.exceptionThrown') {
        errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
      }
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

    const username = 'fresh' + String(Date.now()).slice(-6);
    const status = await evaluate(`fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        username: ${JSON.stringify(username)},
        password: 'love520',
        nickname: '新朋友',
        spaceName: '无草稿测试',
        startDate: '2026-01-01',
        siteCode: ${JSON.stringify(process.env.SITE_CREATE_CODE || 'TESTCODE2')}
      })
    }).then(r => r.status)`, true);
    console.log('register:', status, username);

    await send('Page.navigate', { url: BASE + '/#/notes' });
    await sleep(300);
    await send('Page.reload');
    await waitFor("document.querySelector('.composer') || document.querySelector('.empty-state b')");
    await sleep(400);

    const result = await evaluate(`JSON.stringify({
      composer: !!document.querySelector('.composer'),
      errorTitle: document.querySelector('.empty-state b') ? document.querySelector('.empty-state b').textContent : '',
      status: document.querySelector('#draft-status') ? document.querySelector('#draft-status').textContent : ''
    })`);
    console.log('notes:', result);
    console.log('page errors:', errors.length ? errors.join(' | ') : 'none');
    const parsed = JSON.parse(result);
    if (!parsed.composer || parsed.errorTitle === '加载失败') {
      throw new Error('留言页在无草稿状态下加载失败');
    }

    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT, '56-notes-fresh.png'), Buffer.from(data, 'base64'));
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
