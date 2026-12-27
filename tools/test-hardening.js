'use strict';

/** 安全回归：畸形 URL/Cookie、限流、安全头、HTTPS Cookie。
 *  需要先启动隔离服务：PORT=4180 DATA_DIR=data-test node server.js
 */

const http = require('node:http');

const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 4180);
const SITE_CODE = process.env.SITE_CREATE_CODE || 'TESTCODE2';

function request(path, { method = 'GET', headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? null : Buffer.from(JSON.stringify(body));
    const reqHeaders = { ...headers };
    if (payload) {
      reqHeaders['content-type'] = 'application/json';
      reqHeaders['content-length'] = payload.length;
    }
    const req = http.request({ host: HOST, port: PORT, path, method, headers: reqHeaders }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        let data = null;
        try {
          data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        } catch {
          data = null;
        }
        resolve({ status: res.statusCode, headers: res.headers, data });
      });
    });
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

(async () => {
  const home = await request('/');
  assert(home.status === 200, '正常首页打不开');
  assert(home.headers['content-security-policy'], '缺少 CSP');
  assert(home.headers['x-frame-options'] === 'DENY', '缺少 X-Frame-Options');
  assert(home.headers['referrer-policy'] === 'no-referrer', '缺少 Referrer-Policy');
  assert(home.headers['strict-transport-security'], '缺少 HSTS');
  console.log('headers ok');

  const badUrl = await request('/%E0%A4%A');
  console.log('bad url status:', badUrl.status);
  assert(badUrl.status === 400, '畸形 URL 应返回 400');

  const badCookie = await request('/api/me', { headers: { cookie: 'cs_token=%E0' } });
  console.log('bad cookie status:', badCookie.status);
  assert([400, 401, 500].includes(badCookie.status), '畸形 Cookie 响应异常');

  const after = await request('/');
  assert(after.status === 200, '畸形请求后服务已不可用');

  const loginLimitIp = '203.0.113.10';
  let lastStatus = 0;
  for (let i = 0; i < 21; i += 1) {
    const res = await request('/api/auth/login', {
      method: 'POST',
      headers: { 'x-forwarded-for': loginLimitIp },
      body: { username: 'nobody', password: 'wrongpass' }
    });
    lastStatus = res.status;
  }
  console.log('login 21st status:', lastStatus);
  assert(lastStatus === 429, '登录限流未生效');
  const otherIp = await request('/api/auth/login', {
    method: 'POST',
    headers: { 'x-forwarded-for': '203.0.113.11' },
    body: { username: 'nobody', password: 'wrongpass' }
  });
  assert(otherIp.status === 401, '限流影响了其他 IP');

  const username = `hardening${String(Date.now()).slice(-6)}`;
  const register = await request('/api/auth/register', {
    method: 'POST',
    headers: { 'x-forwarded-proto': 'https' },
    body: {
      username,
      password: 'love520',
      nickname: '安全测试',
      spaceName: '安全测试空间',
      startDate: '2026-01-01',
      siteCode: SITE_CODE
    }
  });
  console.log('https register status:', register.status);
  assert(register.status === 201, 'HTTPS 注册失败');
  const cookie = String(register.headers['set-cookie'] || '');
  assert(/;\s*Secure/i.test(cookie), 'HTTPS 下 Cookie 没有 Secure');
  assert(/HttpOnly/i.test(cookie), 'Cookie 缺少 HttpOnly');
  assert(/SameSite=Lax/i.test(cookie), 'Cookie 缺少 SameSite');

  const final = await request('/');
  assert(final.status === 200, '测试后服务已不可用');
  console.log('ok');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
