'use strict';

/**
 * 在全新的数据库上走一遍「创建空间」流程，并截图空状态。
 * 需要先用 PORT=4180 DATA_DIR=data-test 启动一个服务。
 */

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://127.0.0.1:4180';
const PORT = 9335;
const OUT = path.join(__dirname, 'shots');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let ws;
let seq = 0;
const pending = new Map();
const problems = [];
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
const waitFor = async (expr, timeout = 10000) => {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if (await evaluate(`!!(${expr})`)) return;
    await sleep(120);
  }
  throw new Error('超时: ' + expr);
};

(async () => {
  const chrome = spawn(CHROME, [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    '--user-data-dir=' + path.join(__dirname, '.chrome-onboard'),
    '--no-first-run',
    '--disable-gpu',
    '--hide-scrollbars',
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

    await send('Page.navigate', { url: BASE + '/' });
    await waitFor("document.querySelector('#auth-form')");
    await evaluate("document.querySelector('[data-auth-tab=\"create\"]').click()");
    await waitFor("document.querySelector('[name=nickname]')");
    await evaluate(`(() => {
      const f = document.querySelector('#auth-form');
      f.querySelector('[name=nickname]').value = '小鹿';
      f.querySelector('[name=username]').value = 'deer';
      f.querySelector('[name=password]').value = 'love520';
      f.querySelector('[name=spaceName]').value = '鹿与海的小屋';
      f.querySelector('[name=startDate]').value = '2024-02-14';
      f.requestSubmit();
      return 1;
    })()`);

    await sleep(2500);
    const state = await evaluate(`JSON.stringify({
      hash: location.hash,
      authError: document.querySelector('#auth-error') ? document.querySelector('#auth-error').textContent : null,
      view: document.querySelector('#view') ? document.querySelector('#view').innerText.slice(0, 200) : null,
      app: document.querySelector('#app').innerText.slice(0, 300)
    })`);
    console.log('state:', state);

    await waitFor("document.querySelector('#day-num')");
    const days = await evaluate("document.querySelector('#day-num').textContent");
    const code = await evaluate("document.querySelector('.brand-text h1').textContent");
    console.log('created space:', code, '| days:', days);

    await sleep(900);
    const home = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT, '10-empty-home.png'), Buffer.from(home.data, 'base64'));

    await evaluate("location.hash = '#/album'");
    await waitFor("document.querySelector('.album-empty')");
    await sleep(600);
    const album = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT, '11-empty-album.png'), Buffer.from(album.data, 'base64'));

    await evaluate("location.hash = '#/settings'");
    await waitFor("document.querySelector('.invite-code')");
    const invite = await evaluate("document.querySelector('.invite-code').textContent");
    console.log('invite code:', invite);
    await sleep(400);
    const settings = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT, '12-new-settings.png'), Buffer.from(settings.data, 'base64'));

    // 退出，再用邀请码加入（同时清掉自动登录 token，否则刷新会被 remember 拉回首页）
    await evaluate(
      "localStorage.removeItem('cs_remember_token'); fetch('/api/auth/logout', { method: 'POST' }).then(r => r.status)",
      true
    );
    await sleep(300);
    await send('Page.reload');
    await waitFor("document.querySelector('#auth-form')");
    await evaluate("document.querySelector('[data-auth-tab=\"join\"]').click()");
    await sleep(300);
    await evaluate(`(() => {
      const f = document.querySelector('#auth-form');
      f.querySelector('[name=inviteCode]').value = ${JSON.stringify(invite)};
      f.querySelector('[name=nickname]').value = '阿海';
      f.querySelector('[name=username]').value = 'sea';
      f.querySelector('[name=password]').value = 'love520';
      f.requestSubmit();
      return 1;
    })()`);
    await waitFor("document.querySelector('#day-num')");
    await sleep(500);
    const joinedText = await evaluate("document.querySelector('.people-names').innerText");
    console.log('joined home:', joinedText.split('\n').join(' / '));
    if (!joinedText.includes('阿海')) problems.push('加入空间后没有看到另一半');
    const joined = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT, '13-joined-home.png'), Buffer.from(joined.data, 'base64'));

    if (problems.length) {
      console.log('发现问题:', problems);
      process.exitCode = 1;
    } else {
      console.log('ok');
    }
  } finally {
    try { ws && ws.close(); } catch { /* ignore */ }
    chrome.kill();
    await sleep(400);
    fs.rmSync(path.join(__dirname, '.chrome-onboard'), { recursive: true, force: true });
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
