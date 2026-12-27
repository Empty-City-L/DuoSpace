'use strict';

/** 首页纪念日回归：已过去模式显示已过天数，隐藏开关不出现在首页。
 *  自带隔离服务和浏览器，直接运行：node tools/test-home-dates.js
 */

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { startServer } = require('./test-utils');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 4197;
const CDP_PORT = 9363;
const OUT = path.join(__dirname, 'shots');
const PROFILE = path.join(__dirname, '.chrome-home-dates');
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

function ymd(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  fs.rmSync(PROFILE, { recursive: true, force: true });
  const server = await startServer({ dataDir: 'data-test-home-dates', port: PORT });

  const today = new Date();
  const elapsedDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 348);
  const nextDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 2);
  const hiddenDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 5);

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

    const username = 'home' + String(Date.now()).slice(-6);
    const register = await evaluate(`fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        username: ${JSON.stringify(username)},
        password: 'love52000',
        nickname: '首页测试',
        spaceName: '首页测试空间',
        startDate: '2026-01-01'
      })
    }).then(r => r.status)`, true);
    assert(register === 201, '注册测试账号失败');

    const createDate = (body) => evaluate(`fetch('/api/dates', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(${JSON.stringify(body)})
    }).then(r => r.status)`, true);

    assert((await createDate({
      title: '第一次见面',
      date: ymd(elapsedDate),
      emoji: '✈️',
      countMode: 'elapsed',
      repeat: true,
      showOnHome: true
    })) === 201, '创建已过去纪念日失败');

    assert((await createDate({
      title: '我们的第100天',
      date: ymd(nextDate),
      emoji: '🎉',
      countMode: 'countdown',
      repeat: false,
      showOnHome: true
    })) === 201, '创建未来纪念日失败');

    assert((await createDate({
      title: '首页隐藏的日子',
      date: ymd(hiddenDate),
      emoji: '🙈',
      countMode: 'countdown',
      repeat: false,
      showOnHome: false
    })) === 201, '创建隐藏纪念日失败');

    await send('Page.navigate', { url: `${server.base}/?t=${Date.now()}#/home` });
    await waitFor("document.querySelector('.hero-side')");

    const side = await evaluate("document.querySelector('.hero-side').innerText.replace(/\\s+/g, ' ').trim()");
    console.log('home side:', side);
    assert(side.includes('第一次见面'), '首页没有显示已过去纪念日');
    assert(side.includes('已经 348 天'), '已过去纪念日没有显示已过天数');
    assert(!side.includes('348 天后'), '已过去纪念日仍显示成未来倒计时');
    assert(side.includes('我们的第100天'), '首页没有显示下一个纪念日');
    assert(!side.includes('首页隐藏的日子'), '关闭首页展示的纪念日仍然出现');

    const homeShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT, '69-home-elapsed.png'), Buffer.from(homeShot.data, 'base64'));

    const home = await evaluate(`fetch('/api/home').then(r => r.json()).then((data) => {
      const hidden = data.dates.find((item) => item.title === '首页隐藏的日子');
      const elapsed = data.dates.find((item) => item.title === '第一次见面');
      return JSON.stringify({ hidden: hidden && hidden.showOnHome, elapsed: elapsed && elapsed.showOnHome });
    })`, true);
    const flags = JSON.parse(home);
    assert(flags.hidden === false && flags.elapsed === true, '首页展示开关没有正确保存');

    await evaluate("location.hash = '#/dates'");
    await waitFor("document.querySelector('[data-act=\"add-date\"]')");
    await evaluate("document.querySelector('[data-act=\"add-date\"]').click()");
    await waitFor("document.querySelector('#date-form')");
    const defaultChecked = await evaluate("document.querySelector('#date-form input[name=\"showOnHome\"]').checked");
    assert(defaultChecked === true, '新建纪念日时首页展示开关默认没有打开');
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
