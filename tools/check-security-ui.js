'use strict';

/** 安全功能 UI 验收：注册创建码、两步登录、设置页配额/改密/2FA、后台注册与配额。
 *  自带隔离服务和种子数据，直接运行：node tools/check-security-ui.js
 */

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const {
  startServer,
  request,
  cookieFrom,
  assert,
  totp
} = require('./test-utils');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 4185;
const BASE = `http://127.0.0.1:${PORT}`;
const CDP_PORT = 9361;
const OUT = path.join(__dirname, 'shots');
const PROFILE = path.join(__dirname, '.chrome-security-ui');
const ADMIN_PASSWORD = 'adminpass1';
const ALPHA = { username: 'ui_alpha', password: 'love52000' };
const BETA = { username: 'ui_beta', password: 'love52001' };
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

async function waitFor(expression, timeout = 15000) {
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

async function shot(name, width = 1440, height = 1000) {
  await send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: width < 700
  });
  await sleep(450);
  const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  fs.writeFileSync(path.join(OUT, name), Buffer.from(data, 'base64'));
  console.log('  ✓', name);
}

async function seed() {
  const fullPhoto = `data:image/jpeg;base64,${fs
    .readFileSync(path.join(__dirname, 'seed-images', 'photo1.jpg'))
    .toString('base64')}`;
  const server = await startServer({ dataDir: 'data-test-security-ui', port: PORT });
  const alpha = await request(server.base, '/api/auth/register', {
    method: 'POST',
    body: {
      username: ALPHA.username,
      password: ALPHA.password,
      nickname: '小满',
      spaceName: '小满与阿柚的秘密基地',
      startDate: '2026-01-01'
    }
  });
  assert(alpha.status === 201, '种子账号 alpha 注册失败');
  const alphaCookie = cookieFrom(alpha);

  const admin = await request(server.base, '/api/admin/setup', {
    method: 'POST',
    cookie: alphaCookie,
    body: { password: ADMIN_PASSWORD }
  });
  assert(admin.status === 200, '后台密码设置失败');
  const adminCookie = cookieFrom(admin);

  const users = await request(server.base, '/api/admin/users', { cookie: adminCookie });
  const siteCode = users.data.site.siteCode;
  assert(siteCode && siteCode.length === 8, '站点创建码异常');
  assert(users.data.site.twoFactorEnabled === false, '两步验证默认应为关闭');
  const enableTwoFactor = await request(server.base, '/api/admin/site', {
    method: 'POST',
    cookie: adminCookie,
    body: { twoFactorEnabled: true }
  });
  assert(enableTwoFactor.status === 200 && enableTwoFactor.data.site.twoFactorEnabled, '后台开启两步验证失败');

  const beta = await request(server.base, '/api/auth/register', {
    method: 'POST',
    headers: { 'x-forwarded-for': '203.0.113.31' },
    body: {
      username: BETA.username,
      password: BETA.password,
      nickname: '阿柚',
      spaceName: '阿柚的小宇宙',
      startDate: '2026-02-02',
      siteCode
    }
  });
  assert(beta.status === 201, `种子账号 beta 注册失败：${beta.status} ${JSON.stringify(beta.data)}`);
  const betaCookie = cookieFrom(beta);

  const photo = await request(server.base, '/api/photos', {
    method: 'POST',
    cookie: betaCookie,
    body: { image: fullPhoto, caption: '一起看过的海', takenOn: '2026-10-01' }
  });
  assert(photo.status === 201, '种子照片上传失败');

  const travel = await request(server.base, '/api/photos', {
    method: 'POST',
    cookie: betaCookie,
    body: {
      image: fullPhoto,
      caption: '海边的风',
      takenOn: '2026-09-20',
      albumName: '旅行'
    }
  });
  assert(travel.status === 201, '种子自定义相册上传失败');

  const date = await request(server.base, '/api/dates', {
    method: 'POST',
    cookie: betaCookie,
    body: {
      title: '第一次一起看海',
      date: '2026-09-09',
      emoji: '🌊',
      image: fullPhoto
    }
  });
  assert(date.status === 201, '种子纪念日配图失败');

  const quota = await request(server.base, '/api/admin/quota', {
    method: 'POST',
    cookie: adminCookie,
    body: { spaceId: alpha.data.space.id, quotaMb: 1 }
  });
  assert(quota.status === 200, '种子配额设置失败');

  const setup = await request(server.base, '/api/account/2fa/setup', {
    method: 'POST',
    cookie: betaCookie,
    body: { password: BETA.password }
  });
  assert(setup.status === 200, '种子 2FA 密钥生成失败');
  const secret = setup.data.secret;
  const enabled = await request(server.base, '/api/account/2fa/enable', {
    method: 'POST',
    cookie: betaCookie,
    body: { code: totp(secret) }
  });
  assert(enabled.status === 200, '种子 2FA 开启失败');

  return { server, siteCode, secret };
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  fs.rmSync(PROFILE, { recursive: true, force: true });
  const { server, siteCode, secret } = await seed();
  console.log('seed ok: site code', siteCode);

  const chrome = spawn(CHROME, [
    '--headless=new',
    `--remote-debugging-port=${CDP_PORT}`,
    `--user-data-dir=${PROFILE}`,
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
        ready = (await fetch(`http://127.0.0.1:${CDP_PORT}/json/version`)).ok;
      } catch {
        await sleep(200);
      }
    }
    if (!ready) throw new Error('chrome 未启动');

    const targets = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json();
    const page = targets.find((t) => t.type === 'page');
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
    await send('Page.navigate', { url: BASE + '/' });
    await waitFor("document.querySelector('#auth-form')");
    await shot('security-01-login.png');

    // 注册门槛对本地/公网一致：创建空间必须能看到站点创建码输入框
    await evaluate("document.querySelector('[data-auth-tab=\"create\"]').click()");
    await waitFor("document.querySelector('input[name=\"siteCode\"]')");
    await shot('security-02-register-code.png');

    const closedUi = await evaluate(`(() => {
      state.authConfig = { hasUsers: true, registrationMode: 'closed', requiresSiteCode: false };
      renderAuth('create');
      return Boolean(document.querySelector('.auth-closed'));
    })()`);
    assert(closedUi, '关闭注册时没有提示');
    await shot('security-03-register-closed.png');

    // 恢复真实配置，走两步登录
    await evaluate("state.authConfig = null; renderAuth('login')");
    await waitFor("document.querySelector('input[name=\"username\"]')");
    await evaluate(`(() => {
      const form = document.querySelector('#auth-form');
      form.querySelector('[name="username"]').value = ${JSON.stringify(BETA.username)};
      form.querySelector('[name="password"]').value = ${JSON.stringify(BETA.password)};
      form.requestSubmit();
    })()`);
    await waitFor("document.querySelector('input[name=\"code\"]') && document.querySelector('.auth-twofactor-icon')");
    await shot('security-04-twofactor-login.png');

    await evaluate(`(() => {
      const form = document.querySelector('#auth-form');
      form.querySelector('[name="code"]').value = ${JSON.stringify(totp(secret))};
      form.requestSubmit();
    })()`);
    await waitFor("document.querySelector('.shell')", 20000);
    await evaluate("location.hash = '#/settings'");
    await waitFor("document.querySelector('#storage-meter')");
    const settings = await evaluate(`({
      twofa: document.querySelector('.security-badge')?.textContent.trim(),
      quota: document.querySelector('#storage-meter')?.textContent.replace(/\\s+/g, ' ').trim()
    })`);
    assert(settings.twofa === '已开启', '设置页没有显示 2FA 已开启');
    assert(settings.quota.includes('存储空间'), '设置页缺少配额信息');
    await shot('security-05-settings.png');

    await evaluate("document.querySelector('[data-act=\"change-password\"]').click()");
    await waitFor("document.querySelector('#password-form')");
    await shot('security-06-change-password.png');
    await evaluate("closeModal()");

    await evaluate("document.querySelector('[data-act=\"disable-2fa\"]').click()");
    await waitFor("document.querySelector('#twofa-disable-form')");
    await shot('security-07-disable-2fa.png');
    await evaluate("closeModal()");

    await evaluate("document.querySelector('.settings-account').scrollIntoView({ block: 'center' })");
    await shot('security-08-settings-account.png');

    await evaluate("window.scrollTo(0, 0)");
    await shot('security-09-settings-mobile.png', 390, 900);

    // 相册分组 / 默认纪念日相册 / 上传时新建相册
    await evaluate("location.hash = '#/album'");
    await waitFor("document.querySelector('.album-chips')");
    const albumUi = await evaluate(`({
      chips: Array.from(document.querySelectorAll('.album-chip')).map((el) => el.textContent.replace(/\\s+/g, ' ').trim()),
      photos: document.querySelectorAll('.photo').length
    })`);
    assert(albumUi.chips.some((text) => text.includes('纪念日')), '相册页缺少纪念日相册');
    assert(albumUi.chips.some((text) => text.includes('日常')), '相册页缺少日常相册');
    assert(albumUi.chips.some((text) => text.includes('旅行')), '相册页缺少自定义相册');
    assert(albumUi.photos === 3, `相册照片数量不对：${albumUi.photos}`);
    await waitFor("Array.from(document.querySelectorAll('.photo img')).every(img => img.complete)", 10000);
    const albumImages = await evaluate(`Array.from(document.querySelectorAll('.photo img')).map((img) => ({
      src: img.getAttribute('src'), width: img.naturalWidth, height: img.naturalHeight
    }))`);
    assert(albumImages.every((image) => image.width > 0), '相册图片加载失败');
    await shot('security-14-albums.png');

    await evaluate("Array.from(document.querySelectorAll('.album-chip')).find((el) => el.textContent.includes('旅行')).click()");
    await waitFor("document.querySelectorAll('.photo').length === 1");
    await evaluate("Array.from(document.querySelectorAll('.album-chip')).find((el) => el.textContent.includes('全部')).click()");
    await waitFor("document.querySelectorAll('.photo').length === 3");

    await evaluate("document.querySelector('[data-act=\"upload\"]').click()");
    await waitFor("document.querySelector('#upload-form') && document.querySelector('#upload-album')");
    const options = await evaluate("Array.from(document.querySelectorAll('#upload-album option')).map(o => o.textContent.trim())");
    assert(options.some((text) => text.includes('新建相册')), '上传弹层缺少新建相册选项');
    await evaluate(`(() => {
      const select = document.querySelector('#upload-album');
      select.value = '__new';
      select.dispatchEvent(new Event('change', { bubbles: true }));
      return 1;
    })()`);
    assert((await evaluate("document.querySelector('#new-album-field').hidden")) === false, '选择新建相册后没有出现名字输入框');
    await shot('security-15-upload-album.png');
    await evaluate("closeModal()");

    // 换 alpha（未开启 2FA），完整走一遍开启 → 关闭的前台流程
    await evaluate(`fetch('/api/auth/logout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).then(r => r.status)`, true);
    await evaluate("localStorage.clear()");
    const alphaLogin = await evaluate(`fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: ${JSON.stringify(ALPHA.username)}, password: ${JSON.stringify(ALPHA.password)} })
    }).then(r => r.status)`, true);
    assert(alphaLogin === 200, 'alpha 登录失败');
    await send('Page.reload', { ignoreCache: true });
    await waitFor("document.querySelector('.shell')");
    await evaluate("location.hash = '#/settings'");
    await waitFor("document.querySelector('.settings-account') && document.querySelector('[data-act=\"setup-2fa\"]')", 20000);

    await evaluate("document.querySelector('[data-act=\"setup-2fa\"]').click()");
    await waitFor("document.querySelector('#twofa-start-form')");
    await evaluate(`(() => {
      const form = document.querySelector('#twofa-start-form');
      form.querySelector('[name="password"]').value = ${JSON.stringify(ALPHA.password)};
      form.requestSubmit();
    })()`);
    await waitFor("document.querySelector('#twofa-enable-form')");
    const alphaSecret = await evaluate("document.querySelector('#totp-secret').textContent.replace(/\\s+/g, '')");
    assert(alphaSecret.length >= 32, '验证密钥没有显示');
    await shot('security-10-twofactor-setup.png');
    await evaluate(`(() => {
      const form = document.querySelector('#twofa-enable-form');
      form.querySelector('[name="code"]').value = ${JSON.stringify(totp(alphaSecret))};
      form.requestSubmit();
    })()`);
    await waitFor("document.querySelector('.security-badge.on')", 20000);
    await evaluate("document.querySelector('.settings-account').scrollIntoView({ block: 'center' })");
    await shot('security-11-settings-2fa-on.png');

    await evaluate("document.querySelector('[data-act=\"disable-2fa\"]').click()");
    await waitFor("document.querySelector('#twofa-disable-form')");
    await evaluate(`(() => {
      const form = document.querySelector('#twofa-disable-form');
      form.querySelector('[name="password"]').value = ${JSON.stringify(ALPHA.password)};
      form.querySelector('[name="code"]').value = ${JSON.stringify(totp(alphaSecret))};
      form.requestSubmit();
    })()`);
    await waitFor("!document.querySelector('.security-badge.on') && document.querySelector('[data-act=\"setup-2fa\"]')", 20000);
    console.log('  ✓ 2FA 开启/关闭 UI 流程通过');

    // 后台：用户管理里的注册门槛 + 配额
    const adminLogin = await evaluate(`fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: ${JSON.stringify(ADMIN_PASSWORD)} })
    }).then(r => r.status)`, true);
    assert(adminLogin === 200, '后台登录失败');
    await send('Page.navigate', { url: BASE + '/admin' });
    await waitFor("document.querySelector('#dash') && !document.querySelector('#dash').hidden");
    await send('Emulation.setTimezoneOverride', { timezoneId: 'UTC' });
    const beijingTime = await evaluate("fmtTime('2026-10-21T18:16:58.640Z')");
    assert(beijingTime === '2026-10-22 02:16:58', `后台时区转换不对：${beijingTime}`);
    await send('Emulation.setTimezoneOverride', { timezoneId: 'Asia/Shanghai' });
    await evaluate("document.querySelector('[data-tab=\"users\"]').click()");
    await waitFor("document.querySelector('#site-panel') && !document.querySelector('#site-panel').hidden");
    await waitFor("document.querySelector('[data-quota-input]')");
    const admin = await evaluate(`({
      siteCode: document.querySelector('#site-code').value,
      mode: document.querySelector('#site-mode').value,
      twoFactor: document.querySelector('#site-2fa').checked,
      quota: document.querySelector('[data-quota-input]').value,
      rows: document.querySelectorAll('#log-body tr').length
    })`);
    assert(admin.siteCode === siteCode, '后台创建码显示不对');
    assert(admin.mode === 'code', '后台注册模式显示不对');
    assert(admin.twoFactor === true, '后台两步验证开关状态不对');
    assert(admin.rows >= 2, '后台空间列表不完整');
    await shot('security-12-admin.png');
    await shot('security-13-admin-mobile.png', 390, 900);

    const switchOff = await evaluate(`fetch('/api/admin/site', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ twoFactorEnabled: false })
    }).then(r => r.status)`, true);
    assert(switchOff === 200, '后台关闭两步验证失败');
    await send('Page.navigate', { url: `${BASE}/?t=${Date.now()}#/settings` });
    await waitFor("document.querySelector('.settings-account')");
    const offUi = await evaluate(`({
      badge: document.querySelector('.security-badge')?.textContent.trim(),
      hasButton: Boolean(document.querySelector('[data-act="setup-2fa"], [data-act="disable-2fa"]'))
    })`);
    assert(offUi.badge === '未开放', '关闭总开关后设置页没有显示未开放');
    assert(offUi.hasButton === false, '关闭总开关后设置页仍显示 2FA 按钮');
    await evaluate("document.querySelector('.settings-account').scrollIntoView({ block: 'center' })");
    await shot('security-16-2fa-off.png');

    console.log('ok', { settings, admin });
  } finally {
    try {
      await send('Browser.close');
    } catch {
      /* ignore */
    }
    chrome.kill();
    await server.stop();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
