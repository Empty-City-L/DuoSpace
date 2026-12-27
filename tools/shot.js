'use strict';

/**
 * 用无头 Chrome 给页面截图，方便自检视觉效果。
 * 用法：node tools/shot.js
 */

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = process.env.BASE || 'http://127.0.0.1:4173';
const PORT = 9333;
const OUT = path.join(__dirname, 'shots');
const PROFILE = path.join(__dirname, '.chrome-profile');

fs.mkdirSync(OUT, { recursive: true });
fs.rmSync(PROFILE, { recursive: true, force: true });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let ws;
let seq = 0;
const pending = new Map();
const problems = [];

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
  if (exceptionDetails) {
    throw new Error(
      `求值失败: ${expression} :: ${JSON.stringify(exceptionDetails)}`
    );
  }
  return result.value;
}

async function waitFor(expression, timeout = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await evaluate(`!!(${expression})`)) return;
    await sleep(120);
  }
  throw new Error('等待超时: ' + expression);
}

async function shot(name, width = 1440, height = 1000) {
  await send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: false
  });
  await sleep(450);
  const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(data, 'base64'));
  console.log('  ✓', name);
}

async function goto(url, selector) {
  await send('Page.navigate', { url });
  await waitFor("document.readyState === 'complete'");
  // 仅改 hash 不会触发整页加载，这里强制刷新一次，确保带上了登录 cookie
  if (url.includes('#')) {
    await sleep(200);
    await send('Page.reload');
    await waitFor("document.readyState === 'complete'");
  }
  if (selector) await waitFor(`document.querySelector(${JSON.stringify(selector)})`);
  await sleep(500);
}

async function main() {
  const chrome = spawn(
    CHROME,
    [
      '--headless=new',
      `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${PROFILE}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-gpu',
      '--hide-scrollbars',
      '--window-size=1440,1000',
      'about:blank'
    ],
    { stdio: 'ignore' }
  );

  try {
    let version = null;
    for (let i = 0; i < 60; i += 1) {
      try {
        const res = await fetch(`http://127.0.0.1:${PORT}/json/version`);
        if (res.ok) {
          version = await res.json();
          break;
        }
      } catch {
        /* retry */
      }
      await sleep(250);
    }
    if (!version) throw new Error('Chrome 没有启动');

    const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    const page = targets.find((item) => item.type === 'page');
    if (!page) throw new Error('没有页面目标');

    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true });
      ws.addEventListener('error', reject, { once: true });
    });

    ws.addEventListener('message', (event) => {
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
        return;
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        problems.push(msg.params.exceptionDetails.text + ' ' + (msg.params.exceptionDetails.exception?.description || ''));
      }
      if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
        problems.push(msg.params.entry.text);
      }
      if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        problems.push(msg.params.args.map((a) => a.value ?? a.description).join(' '));
      }
    });

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Log.enable');

    console.log('登录页');
    await goto(`${BASE}/`, '.auth-panel');
    await shot('01-auth');

    console.log('创建空间页');
    await evaluate("document.querySelector('[data-auth-tab=\"create\"]').click()");
    await waitFor("document.querySelector('[name=nickname]')");
    await sleep(300);
    await shot('01b-auth-create');
    await evaluate("document.querySelector('[data-auth-tab=\"login\"]').click()");
    await waitFor("document.querySelector('.auth-panel-title')");

    console.log('登录中');
    await evaluate(
      `fetch('/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'xiaoman',password:'love520'})}).then(r=>r.status)`,
      true
    );

    console.log('首页');
    await goto(`${BASE}/#/home`, '#day-num');
    await shot('02-home', 1440, 1160);

    console.log('相册');
    await evaluate("location.hash = '#/album'");
    await waitFor("document.querySelector('.photo-grid, .album-empty')");
    await sleep(700);
    await shot('03-album', 1440, 1200);

    console.log('上传弹层');
    await evaluate("document.querySelector('[data-act=\"upload\"]').click()");
    await waitFor("document.querySelector('#upload-form')");
    await sleep(400);
    await shot('03b-upload', 1440, 1000);
    await evaluate("document.querySelector('#upload-form [data-act=\"close-modal\"]').click()");

    console.log('照片预览');
    await evaluate("document.querySelector('.photo').click()");
    await waitFor("document.querySelector('.lightbox')");
    await sleep(600);
    await shot('03c-lightbox', 1440, 1000);
    await evaluate("document.querySelector('.lightbox-close').click()");

    console.log('留言');
    await evaluate("location.hash = '#/notes'");
    await waitFor("document.querySelector('.composer')");
    await sleep(500);
    await shot('04-notes', 1440, 1080);

    console.log('清单');
    await evaluate("location.hash = '#/todos'");
    await waitFor("document.querySelector('.todo-panel')");
    await sleep(500);
    await shot('05-todos', 1440, 1040);

    console.log('纪念日');
    await evaluate("location.hash = '#/dates'");
    await waitFor("document.querySelector('.date-grid, .empty')");
    await sleep(500);
    await shot('06-dates', 1440, 900);

    console.log('添加纪念日弹层');
    await evaluate("document.querySelector('[data-act=\"add-date\"]').click()");
    await waitFor("document.querySelector('#date-form')");
    await sleep(400);
    await shot('06b-date-modal', 1440, 1000);
    await evaluate("document.querySelector('#date-form [data-act=\"close-modal\"]').click()");

    console.log('设置');
    await evaluate("location.hash = '#/settings'");
    await waitFor("document.querySelector('.settings-grid')");
    await sleep(500);
    await shot('07-settings', 1440, 1180);

    console.log('手机端');
    await send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true
    });
    await evaluate("location.hash = '#/home'");
    await waitFor("document.querySelector('#day-num')");
    await sleep(800);
    const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
    fs.writeFileSync(path.join(OUT, '08-mobile.jpg'), Buffer.from(data, 'base64'));
    console.log('  ✓ 08-mobile');

    console.log('手机端 · 相册');
    await evaluate("location.hash = '#/album'");
    await waitFor("document.querySelector('.month-row')");
    await sleep(700);
    const albumShot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
    fs.writeFileSync(path.join(OUT, '09-mobile-album.jpg'), Buffer.from(albumShot.data, 'base64'));
    console.log('  ✓ 09-mobile-album');

    console.log('交互测试');
    await evaluate("location.hash = '#/notes'");
    await waitFor("document.querySelector('#note-input')");
    await evaluate(
      `(() => { const t = document.querySelector('#note-input'); t.value = '自动化测试留言'; document.querySelector('[data-act="send-note"]').click(); return 1; })()`
    );
    await waitFor("[...document.querySelectorAll('.note-text')].some(el => el.textContent.includes('自动化测试留言'))");
    console.log('  ✓ 发送留言');

    await evaluate("location.hash = '#/todos'");
    await waitFor("document.querySelector('#todo-input')");
    await evaluate(
      `(() => { const i = document.querySelector('#todo-input'); i.value = '自动化测试待办'; document.querySelector('[data-act="add-todo"]').click(); return 1; })()`
    );
    await waitFor("[...document.querySelectorAll('.todo-text')].some(el => el.textContent.includes('自动化测试待办'))");
    console.log('  ✓ 添加清单');

    await evaluate(
      `(() => { const item = [...document.querySelectorAll('.todo-item')].find(el => el.textContent.includes('自动化测试待办')); item.querySelector('.check').click(); return 1; })()`
    );
    await sleep(600);
    const todoDone = await evaluate(
      `[...document.querySelectorAll('.todo-item')].some(el => el.textContent.includes('自动化测试待办') && el.classList.contains('done'))`
    );
    if (!todoDone) problems.push('清单勾选没有生效');
    console.log('  ✓ 勾选完成');

    await evaluate("location.hash = '#/dates'");
    await waitFor("document.querySelector('[data-act=\"add-date\"]')");
    await evaluate("document.querySelector('[data-act=\"add-date\"]').click()");
    await waitFor("document.querySelector('#date-form')");
    await evaluate(
      `(() => { const f = document.querySelector('#date-form'); f.querySelector('[name=title]').value = '自动化测试日'; f.querySelector('[name=date]').value = '2030-01-01'; f.requestSubmit(); return 1; })()`
    );
    await waitFor("[...document.querySelectorAll('.date-title')].some(el => el.textContent.includes('自动化测试日'))");
    console.log('  ✓ 添加纪念日');

    // 清理测试数据
    await evaluate(
      `(async () => {
        const notes = await (await fetch('/api/notes')).json();
        const note = notes.notes.find(n => n.content === '自动化测试留言');
        if (note) await fetch('/api/notes/' + note.id, { method: 'DELETE' });
        const todos = await (await fetch('/api/todos')).json();
        const todo = todos.todos.find(t => t.content === '自动化测试待办');
        if (todo) await fetch('/api/todos/' + todo.id, { method: 'DELETE' });
        const dates = await (await fetch('/api/dates')).json();
        const date = dates.dates.find(d => d.title === '自动化测试日');
        if (date) await fetch('/api/dates/' + date.id, { method: 'DELETE' });
        return 'cleaned';
      })()`,
      true
    );
    console.log('  ✓ 测试数据已清理');

    if (problems.length) {
      console.log('\n页面报错:');
      for (const item of [...new Set(problems)]) console.log('  -', item);
    } else {
      console.log('\n没有页面报错 ✓');
    }
  } finally {
    try {
      if (ws) ws.close();
    } catch {
      /* ignore */
    }
    chrome.kill();
    await sleep(400);
    fs.rmSync(PROFILE, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
