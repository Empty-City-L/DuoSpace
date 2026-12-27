'use strict';

/** 设备访问记录接口测试。
 *  需要先启动隔离服务：PORT=4180 DATA_DIR=data-test node server.js
 */

const BASE = process.env.BASE || 'http://127.0.0.1:4180';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admintest123';

const UA_WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36 Edg/152.0.0.0';
const UA_IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1';
const UA_XIAOMI = 'Mozilla/5.0 (Linux; U; Android 17; zh-cn; 2410DPN6CC Build/CP2A.260605.016) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.7049.79 Mobile Safari/537.36 XiaoMi/MiuiBrowser/20.29.1031010';
const UA_SAMSUNG = 'Mozilla/5.0 (Linux; Android 13; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';
const UA_HARMONY = 'Mozilla/5.0 (Linux; Android 12; NOH-AN00; HarmonyOS 3.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/114.0.0.0 Safari/537.36 HuaweiBrowser/14.0.0.0';
const UA_HARMONY_NEXT = 'Mozilla/5.0 (Phone; OpenHarmony 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/114.0.0.0 Safari/537.36 ArkWeb/4.1.6.1 Mobile';
const UA_CURL = 'curl/8.22.0';

function cookiesOf(res) {
  const values = res.headers.getSetCookie
    ? res.headers.getSetCookie()
    : [res.headers.get('set-cookie')].filter(Boolean);
  return values.map((value) => value.split(';')[0]).join('; ');
}

async function request(path, { method = 'GET', ua = UA_WIN, cookie = '', body, ip } = {}) {
  const headers = { 'user-agent': ua };
  if (cookie) headers.cookie = cookie;
  if (ip) headers['x-forwarded-for'] = ip;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'manual'
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, data, cookie: cookiesOf(res) };
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

(async () => {
  const suffix = String(Date.now()).slice(-6);
  const owner = `owner${suffix}`;
  const partner = `partner${suffix}`;

  let res = await request('/api/auth/register', {
    method: 'POST',
    body: {
      username: owner,
      password: 'love520',
      nickname: '设备测试',
      spaceName: '设备测试空间',
      startDate: '2026-01-01',
      siteCode: process.env.SITE_CREATE_CODE || 'TESTCODE2'
    }
  });
  assert(res.status === 201, `注册失败: ${res.status} ${JSON.stringify(res.data)}`);
  const inviteCode = res.data.space.inviteCode;
  let ownerCookie = res.cookie;
  console.log('owner space:', inviteCode);

  res = await request('/api/auth/login', {
    method: 'POST',
    body: { username: owner, password: 'love520' }
  });
  assert(res.status === 200, '房主登录失败');
  ownerCookie = res.cookie;

  for (const path of ['/api/home', '/api/notes', '/api/dates']) {
    res = await request(path, { cookie: ownerCookie });
    assert(res.status === 200, `房主访问 ${path} 失败`);
  }
  res = await request('/api/notes', {
    method: 'POST',
    cookie: ownerCookie,
    body: { content: '设备测试留言', mood: '🥰' }
  });
  assert(res.status === 201, '发送留言失败');
  res = await request('/api/dates', {
    method: 'POST',
    cookie: ownerCookie,
    body: { title: '设备测试纪念日', date: '2026-12-12', emoji: '💗', repeat: true, countMode: 'countdown' }
  });
  assert(res.status === 201, `添加纪念日失败: ${JSON.stringify(res.data)}`);
  res = await request('/api/profile', {
    method: 'PATCH',
    cookie: ownerCookie,
    body: { nickname: '设备测试' }
  });
  assert(res.status === 200, '修改资料失败');

  res = await request('/api/auth/register', {
    method: 'POST',
    ua: UA_IPHONE,
    body: {
      username: partner,
      password: 'love520',
      nickname: '手机测试',
      inviteCode
    }
  });
  assert(res.status === 201, `加入空间失败: ${JSON.stringify(res.data)}`);
  const partnerCookie = res.cookie;
  await request('/api/home', { ua: UA_IPHONE, cookie: partnerCookie });
  await request('/api/notes', { ua: UA_IPHONE, cookie: partnerCookie });

  // Android 型号代码从设备库映射成市场名
  await request('/api/home', { ua: UA_XIAOMI, cookie: ownerCookie });
  await request('/api/home', { ua: UA_SAMSUNG, cookie: ownerCookie });
  await request('/api/home', { ua: UA_HARMONY, cookie: ownerCookie });
  await request('/api/home', { ua: UA_HARMONY_NEXT, cookie: ownerCookie });

  // 脚本请求应被隐藏
  await request('/', { ua: UA_CURL });

  // 型号提示：未登录必须拒绝，登录后写入
  res = await request('/api/device-hint', {
    method: 'POST',
    body: { model: '', platform: 'Windows', platformVersion: '15.0.0', architecture: 'x86', bitness: '64' }
  });
  assert(res.status === 401, '未登录的型号提示应返回 401');
  res = await request('/api/device-hint', {
    method: 'POST',
    cookie: ownerCookie,
    body: { model: '', platform: 'Windows', platformVersion: '15.0.0', architecture: 'x86', bitness: '64' }
  });
  assert(res.status === 200, '型号提示写入失败');

  // 用一个公网 IP 生成设备，验证归属地查询（网络失败时允许为空）
  await request('/api/home', { cookie: ownerCookie, ip: '8.8.8.8' });

  res = await request('/api/admin/setup', {
    method: 'POST',
    cookie: ownerCookie,
    body: { password: ADMIN_PASSWORD }
  });
  let adminCookie = res.cookie;
  if (res.status !== 200) {
    res = await request('/api/admin/login', { method: 'POST', body: { password: ADMIN_PASSWORD } });
    assert(res.status === 200, `后台密码既不能设置也不能登录: ${JSON.stringify(res.data)}`);
    adminCookie = res.cookie;
  }

  res = await request('/api/device-hint', {
    method: 'POST',
    cookie: adminCookie,
    body: { model: '', platform: 'Windows', platformVersion: '15.0.0', architecture: 'x86', bitness: '64' }
  });
  assert(res.status === 200, '后台会话的型号提示失败');

  res = await request('/api/admin/devices');
  assert(res.status === 401, '未登录访问设备接口应返回 401');

  res = await request('/api/admin/devices', { cookie: adminCookie });
  assert(res.status === 200, `设备列表失败: ${res.status}`);
  const devices = res.data.devices || [];
  const summary = res.data.summary || {};
  console.log('devices:', devices.map((d) => `${d.type}/${d.model}/${d.browser}/${d.user ? d.user.nickname : '未登录'}`));
  console.log('summary:', summary);

  const win = devices.find((device) => device.ip === '127.0.0.1' && device.model.includes('Windows'));
  const iphone = devices.find((device) => device.ip === '127.0.0.1' && device.model === 'iPhone');
  const xiaomi = devices.find((device) => device.model === '小米 15 Pro');
  const samsung = devices.find((device) => device.model === '三星 Galaxy S23 Ultra');
  const harmony = devices.find((device) => device.model === '华为 Mate 40 Pro 5G');
  const harmonyNext = devices.find((device) => device.model === 'HarmonyOS 设备');
  assert(win, '没有识别出 Windows 设备');
  assert(iphone, '没有识别出 iPhone 设备');
  assert(xiaomi, '小米型号代码没有映射成市场名');
  assert(samsung, '三星型号代码没有映射成市场名');
  assert(harmony, '鸿蒙型号代码没有映射成市场名');
  assert(harmony.type === '手机' && harmony.os === 'HarmonyOS 3.0', '鸿蒙系统/类型解析不对');
  assert(harmony.browser.startsWith('华为浏览器'), '华为浏览器解析不对');
  assert(harmonyNext && harmonyNext.os === 'OpenHarmony 5.0', 'OpenHarmony 解析不对');
  assert(win.type === '桌面' && win.os === 'Windows 10/11', 'Windows 类型/系统解析不对');
  assert(win.browser.startsWith('Edge'), 'Edge 浏览器解析不对');
  assert(win.model === 'Windows 11 电脑', 'Client Hints 型号没有生效');
  assert(win.location && win.location.label === '内网', '内网 IP 归属地不对');
  assert(iphone.type === '手机' && iphone.os === 'iOS 18.6', 'iPhone 类型/系统解析不对');
  assert(iphone.location && iphone.location.label === '内网', 'iPhone 归属地不对');
  assert(devices.every((device) => device.type !== '脚本'), '脚本请求没有被隐藏');
  assert(summary.devices === devices.length, '设备统计数量不对');
  assert(summary.requests24h >= 8, '24h 请求统计偏低');
  assert(summary.logins24h >= 1, '24h 登录统计不对');
  const publicDevice = devices.find((device) => device.ip === '8.8.8.8');
  console.log('public location:', publicDevice ? publicDevice.location : 'missing');

  res = await request(`/api/admin/devices/${win.key}`, { cookie: adminCookie });
  assert(res.status === 200, 'Windows 设备详情失败');
  const winTitles = res.data.ops.map((op) => op.title);
  console.log('windows ops:', winTitles.slice(0, 8));
  assert(winTitles.includes('账号登录成功'), '缺少登录操作');
  assert(winTitles.includes('发送留言'), '缺少留言操作');
  assert(winTitles.includes('添加纪念日'), '缺少纪念日操作');
  assert(res.data.device.user && res.data.device.user.username === owner, '设备使用人不对');
  assert(res.data.device.location && res.data.device.location.label === '内网', '设备详情缺少归属地');

  res = await request(`/api/admin/devices/${win.key}/name`, { method: 'POST', body: { name: '我的电脑' } });
  assert(res.status === 401, '未登录命名设备应返回 401');
  res = await request(`/api/admin/devices/${win.key}/name`, {
    method: 'POST',
    cookie: adminCookie,
    body: { name: '我的电脑' }
  });
  assert(res.status === 200, '命名设备失败');
  res = await request('/api/admin/devices', { cookie: adminCookie });
  const renamed = res.data.devices.find((device) => device.key === win.key);
  assert(renamed && renamed.alias === '我的电脑', '自定义设备名没有生效');
  res = await request(`/api/admin/devices/${win.key}`, { cookie: adminCookie });
  assert(res.data.device.alias === '我的电脑', '设备详情没有自定义名');
  res = await request(`/api/admin/devices/${win.key}/name`, {
    method: 'POST',
    cookie: adminCookie,
    body: { name: '' }
  });
  assert(res.status === 200, '清除设备名失败');
  res = await request('/api/admin/devices', { cookie: adminCookie });
  const restored = res.data.devices.find((device) => device.key === win.key);
  assert(restored && restored.alias === '', '清除自定义设备名没有生效');

  res = await request(`/api/admin/devices/${iphone.key}`, { cookie: adminCookie });
  assert(res.status === 200, 'iPhone 设备详情失败');
  assert(res.data.ops.some((op) => op.title === '注册账号'), 'iPhone 缺少注册操作');
  assert(res.data.device.user && res.data.device.user.username === partner, 'iPhone 使用人不对');

  console.log('ok');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
