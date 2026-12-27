'use strict';

/** 注册门槛与每空间配额回归。
 *  自带隔离服务，直接运行：node tools/test-gate-quota.js
 */

const { startServer, request, cookieFrom, assert, imageDataUrl } = require('./test-utils');

const PORT = 4192;
const PUBLIC_IP = '203.0.113.22';

function registerBody(username, extra = {}) {
  return {
    username,
    password: 'love52000',
    nickname: username,
    spaceName: `${username} 的空间`,
    startDate: '2026-01-01',
    ...extra
  };
}

(async () => {
  const server = await startServer({ dataDir: 'data-test-gate-quota', port: PORT });

  try {
    const first = await request(server.base, '/api/auth/register', {
      method: 'POST',
      body: registerBody('gate_alpha')
    });
    assert(first.status === 201, `首个账号注册失败：${first.status} ${JSON.stringify(first.data)}`);
    const cookieA = cookieFrom(first);

    const admin = await request(server.base, '/api/admin/setup', {
      method: 'POST',
      cookie: cookieA,
      body: { password: 'adminpass1' }
    });
    assert(admin.status === 200, '后台密码设置失败');
    const adminCookie = cookieFrom(admin);

    const users = await request(server.base, '/api/admin/users', { cookie: adminCookie });
    assert(users.status === 200, '后台用户列表读取失败');
    const originalCode = users.data.site.siteCode;
    assert(originalCode && originalCode.length === 8, '站点创建码没有生成');
    assert(users.data.site.mode === 'code', '默注册模式不是创建码');

    const publicConfig = await request(server.base, '/api/auth/config', {
      headers: { 'x-forwarded-for': PUBLIC_IP }
    });
    assert(publicConfig.data.requiresSiteCode === true, '公网访问没有要求创建码');
    const localConfig = await request(server.base, '/api/auth/config');
    assert(localConfig.data.requiresSiteCode === true, '本机预览也应要求创建码');

    const noCode = await request(server.base, '/api/auth/register', {
      method: 'POST',
      headers: { 'x-forwarded-for': PUBLIC_IP },
      body: registerBody('gate_nocode')
    });
    assert(noCode.status === 403, '没有创建码也能注册新空间');

    const wrongCode = await request(server.base, '/api/auth/register', {
      method: 'POST',
      headers: { 'x-forwarded-for': PUBLIC_IP },
      body: registerBody('gate_wrong', { siteCode: 'WRONG123' })
    });
    assert(wrongCode.status === 403, '错误创建码也能注册新空间');

    const goodCode = await request(server.base, '/api/auth/register', {
      method: 'POST',
      headers: { 'x-forwarded-for': PUBLIC_IP },
      body: registerBody('gate_beta', { siteCode: originalCode })
    });
    assert(goodCode.status === 201, `正确创建码注册失败：${goodCode.status} ${JSON.stringify(goodCode.data)}`);

    const rotated = await request(server.base, '/api/admin/site', {
      method: 'POST',
      cookie: adminCookie,
      body: { rotateCode: true }
    });
    assert(rotated.status === 200, '轮换创建码失败');
    const newCode = rotated.data.site.siteCode;
    assert(newCode !== originalCode, '创建码没有变化');

    const oldCodeRegister = await request(server.base, '/api/auth/register', {
      method: 'POST',
      headers: { 'x-forwarded-for': PUBLIC_IP },
      body: registerBody('gate_old', { siteCode: originalCode })
    });
    assert(oldCodeRegister.status === 403, '旧创建码仍然可以注册');

    const newCodeRegister = await request(server.base, '/api/auth/register', {
      method: 'POST',
      headers: { 'x-forwarded-for': PUBLIC_IP },
      body: registerBody('gate_new', { siteCode: newCode })
    });
    assert(newCodeRegister.status === 201, '新创建码注册失败');

    const close = await request(server.base, '/api/admin/site', {
      method: 'POST',
      cookie: adminCookie,
      body: { mode: 'closed' }
    });
    assert(close.status === 200 && close.data.site.mode === 'closed', '关闭注册失败');

    const closedPublic = await request(server.base, '/api/auth/config', {
      headers: { 'x-forwarded-for': PUBLIC_IP }
    });
    assert(closedPublic.data.registrationMode === 'closed', '公网配置没有反映关闭状态');

    const closedRegister = await request(server.base, '/api/auth/register', {
      method: 'POST',
      headers: { 'x-forwarded-for': PUBLIC_IP },
      body: registerBody('gate_closed', { siteCode: newCode })
    });
    assert(closedRegister.status === 403, '关闭注册后仍能创建空间');

    const joinClosed = await request(server.base, '/api/auth/register', {
      method: 'POST',
      headers: { 'x-forwarded-for': PUBLIC_IP },
      body: registerBody('gate_join', { inviteCode: first.data.space.inviteCode })
    });
    assert(joinClosed.status === 201, '关闭新空间注册时，用邀请码加入也被挡住了');

    const open = await request(server.base, '/api/admin/site', {
      method: 'POST',
      cookie: adminCookie,
      body: { mode: 'open' }
    });
    assert(open.status === 200 && open.data.site.mode === 'open', '开放注册失败');

    const openRegister = await request(server.base, '/api/auth/register', {
      method: 'POST',
      headers: { 'x-forwarded-for': PUBLIC_IP },
      body: registerBody('gate_open')
    });
    assert(openRegister.status === 201, '开放注册后仍不能创建空间');

    const quota = await request(server.base, '/api/admin/quota', {
      method: 'POST',
      cookie: adminCookie,
      body: { spaceId: first.data.space.id, quotaMb: 1 }
    });
    assert(quota.status === 200 && quota.data.storage.quotaMb === 1, '设置配额失败');

    const invalidQuota = await request(server.base, '/api/admin/quota', {
      method: 'POST',
      cookie: adminCookie,
      body: { spaceId: first.data.space.id, quotaMb: 0 }
    });
    assert(invalidQuota.status === 400, '非法配额没有被拒绝');

    const small = await request(server.base, '/api/photos', {
      method: 'POST',
      cookie: cookieA,
      body: { image: imageDataUrl(100 * 1024), caption: '小图', takenOn: '2026-10-01' }
    });
    assert(small.status === 201, `配额内上传失败：${small.status} ${JSON.stringify(small.data)}`);
    assert(small.data.storage.usedBytes >= 100 * 1024, '上传后配额用量没有增加');

    const big = await request(server.base, '/api/photos', {
      method: 'POST',
      cookie: cookieA,
      body: { image: imageDataUrl(1000 * 1024), caption: '大图', takenOn: '2026-10-02' }
    });
    assert(big.status === 413, `超额上传没有被拒绝：${big.status}`);

    const me = await request(server.base, '/api/me', { cookie: cookieA });
    assert(me.status === 200 && me.data.storage.usedBytes >= 100 * 1024, '/api/me 没有返回正确的用量');

    const deleted = await request(server.base, `/api/photos/${small.data.photo.id}`, {
      method: 'DELETE',
      cookie: cookieA
    });
    assert(deleted.status === 200, '删除照片失败');
    assert(deleted.data.storage.usedBytes === 0, '删除照片后用量没有回落');

    console.log('注册门槛测试通过：创建码、错误码、轮换、关闭/开放模式均生效');
    console.log('配额测试通过：超额上传被拒绝，删除后用量回落');
  } finally {
    await server.stop();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
