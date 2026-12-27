'use strict';

/** 后台页面验收：独立密码登录、日志分页、用户管理。 */

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = process.env.BASE || 'http://127.0.0.1:4173';
const PASSWORD = process.env.ADMIN_PASSWORD || 'admintest123';
const PORT = 9341;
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
    '--user-data-dir=' + path.join(__dirname, '.chrome-admin2'),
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

    await send('Page.navigate', { url: BASE + '/admin' });
    await waitFor("!document.querySelector('#gate-login').hidden");
    await sleep(500);
    await shot('45-admin-password.png');

    await evaluate(`(() => {
      const f = document.querySelector('#login-form');
      f.querySelector('[name=password]').value = ${JSON.stringify(PASSWORD)};
      f.requestSubmit();
      return 1;
    })()`);
    await waitFor("!document.querySelector('#dash').hidden", 20000);
    await sleep(900);
    const summary = await evaluate(`JSON.stringify({
      stats: document.querySelectorAll('.admin-stat').length,
      rows: document.querySelectorAll('#log-body tr').length,
      count: document.querySelector('#log-count').textContent
    })`);
    console.log('dashboard:', summary);
    await shot('46-admin-logs.png');

    await evaluate("document.querySelector('[data-tab=\"users\"]').click()");
    await waitFor("document.querySelector('[data-reset]')");
    await sleep(500);
    await shot('47-admin-users.png');

    // 换邀请码：旧码立即失效、新码可访问专属页
    const oldCode = await evaluate("document.querySelector('[data-rotate]').dataset.code");
    await evaluate(`(() => {
      window.confirm = () => true;
      document.querySelector('[data-rotate]').click();
      return 1;
    })()`);
    await waitFor(
      `document.querySelector('[data-rotate]').dataset.code !== ${JSON.stringify(oldCode)}`
    );
    const newCode = await evaluate("document.querySelector('[data-rotate]').dataset.code");
    const oldStatus = await evaluate(`fetch('/api/welcome?code=${oldCode}').then(r => r.status)`, true);
    const newStatus = await evaluate(`fetch('/api/welcome?code=${newCode}').then(r => r.status)`, true);
    console.log('rotate:', JSON.stringify({ oldCode, newCode, oldStatus, newStatus }));
    if (newStatus !== 200 || oldStatus !== 404) throw new Error('邀请码轮换校验失败');
    await shot('60-admin-rotate.png');

    console.log('devices');
    await evaluate("document.querySelector('[data-tab=\"devices\"]').click()");
    await waitFor("document.querySelector('#log-body tr[data-device-key]')");
    await sleep(500);
    const deviceRows = await evaluate(`JSON.stringify({
      rows: document.querySelectorAll('#log-body tr[data-device-key]').length,
      stats: [...document.querySelectorAll('#device-stats b')].map((el) => el.textContent),
      filter: document.querySelectorAll('#device-user-filter button').length
    })`);
    console.log('device rows:', deviceRows);
    if (!JSON.parse(deviceRows).rows) throw new Error('设备列表为空');
    const deviceWrap = await evaluate(`JSON.stringify({
      cls: document.querySelector('.admin-table-wrap').className,
      maxHeight: getComputedStyle(document.querySelector('.admin-table-wrap')).maxHeight,
      overflow: getComputedStyle(document.querySelector('.admin-table-wrap')).overflow
    })`);
    console.log('device table wrap:', deviceWrap);
    if (!JSON.parse(deviceWrap).cls.includes('ad-devices-mode')) throw new Error('设备表格没有切到整页滚动');
    await shot('62-admin-devices.png');

    await evaluate(`(() => {
      const button = [...document.querySelectorAll('#device-user-filter button')]
        .find((el) => el.textContent.includes('设备测试'));
      button.click();
      return 1;
    })()`);
    const filteredRows = await evaluate("document.querySelectorAll('#log-body tr[data-device-key]').length");
    console.log('device user filter rows:', filteredRows);
    if (!filteredRows || filteredRows >= JSON.parse(deviceRows).rows) throw new Error('设备按人筛选不对');

    await evaluate(`(() => {
      document.querySelector('#device-user-filter [data-device-user="all"]').click();
      const input = document.querySelector('#search-input');
      input.value = 'iPhone';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      return 1;
    })()`);
    await sleep(700);
    const searchedRows = await evaluate("document.querySelectorAll('#log-body tr[data-device-key]').length");
    console.log('device search rows:', searchedRows);
    if (searchedRows !== 1) throw new Error('设备搜索不对');
    await evaluate(`(() => {
      const input = document.querySelector('#search-input');
      input.value = '';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      return 1;
    })()`);
    await sleep(700);

    await evaluate(`(() => {
      const row = [...document.querySelectorAll('#log-body tr[data-device-key]')]
        .find((el) => el.textContent.includes('Windows')) || document.querySelector('#log-body tr[data-device-key]');
      row.click();
      return 1;
    })()`);
    await waitFor("!document.querySelector('#device-modal').hidden");
    await waitFor("document.querySelector('#device-modal-content .ad-op')");
    await sleep(400);
    const deviceDetail = await evaluate(`JSON.stringify({
      title: document.querySelector('#device-modal-content .ad-title-line h3').textContent,
      ip: document.querySelector('#device-modal-content .ad-ip').textContent,
      location: document.querySelector('#device-modal-content .ad-loc') ? document.querySelector('#device-modal-content .ad-loc').textContent : '',
      ops: document.querySelectorAll('#device-modal-content .ad-op').length
    })`);
    console.log('device detail:', deviceDetail);
    if (!JSON.parse(deviceDetail).ops) throw new Error('设备操作记录为空');
    if (!JSON.parse(deviceDetail).location) throw new Error('设备归属地没有显示');
    if (!(await evaluate("!!document.querySelector('#device-modal-content [data-rename-device]')"))) {
      throw new Error('设备命名按钮没有显示');
    }
    await shot('63-admin-device-detail.png');

    await evaluate(`(() => {
      window.prompt = () => '测试设备名';
      document.querySelector('#device-modal-content [data-rename-device]').click();
      return 1;
    })()`);
    await waitFor("document.querySelector('#device-modal-content .ad-title-line h3').textContent === '测试设备名'");
    await shot('63b-admin-device-renamed.png');
    await evaluate(`(() => {
      window.prompt = () => '';
      document.querySelector('#device-modal-content [data-rename-device]').click();
      return 1;
    })()`);
    await waitFor("document.querySelector('#device-modal-content .ad-title-line h3').textContent !== '测试设备名'");
    await evaluate("document.querySelector('#device-modal .ad-close').click()");

    const welcomeRemoved = JSON.parse(await evaluate(`JSON.stringify({
      tab: !!document.querySelector('[data-tab="welcome"]'),
      editor: !!document.querySelector('#welcome-editor')
    })`));
    if (welcomeRemoved.tab || welcomeRemoved.editor) {
      throw new Error('网页后台仍存在专属页入口');
    }
    const adminWelcomeStatus = await evaluate(`fetch('/api/admin/welcome').then(r => r.status)`, true);
    if (adminWelcomeStatus !== 404) throw new Error('专属页后台接口仍存在');
    console.log('admin welcome status:', adminWelcomeStatus);
    await shot('61-admin-no-welcome-tab.png');

    await evaluate("document.querySelector('[data-tab=\"access\"]').click()");
    await waitFor("document.querySelector('#search-input')");
    await evaluate(`(() => {
      const input = document.querySelector('#search-input');
      input.value = '127.0.0.1';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      return 1;
    })()`);
    await sleep(900);
    const searchCount = await evaluate("document.querySelectorAll('#log-body tr').length");
    console.log('search rows:', searchCount);
    await shot('48-admin-search.png');

    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await evaluate("document.querySelector('[data-tab=\"devices\"]').click()");
    await waitFor("document.querySelector('#log-body tr[data-device-key]')");
    await sleep(500);
    await shot('64-admin-devices-mobile.png');
    await evaluate("document.querySelector('#log-body tr[data-device-key]').click()");
    await waitFor("!document.querySelector('#device-modal').hidden");
    await waitFor("document.querySelector('#device-modal-content .ad-op')");
    await sleep(350);
    await shot('65-admin-device-mobile.png');
  } finally {
    try { ws && ws.close(); } catch { /* ignore */ }
    chrome.kill();
    await sleep(300);
    fs.rmSync(path.join(__dirname, '.chrome-admin2'), { recursive: true, force: true });
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
