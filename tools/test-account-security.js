'use strict';

/** 自助改密 / TOTP 两步验证 / 后台重置密码后清除 2FA。
 *  自带隔离服务，直接运行：node tools/test-account-security.js
 */

const { startServer, request, cookieFrom, assert, totp } = require('./test-utils');

const PORT = 4193;
const USERNAME = 'security_alpha';
const PASSWORD = 'love52000';
const NEW_PASSWORD = 'love52001';

(async () => {
  const server = await startServer({ dataDir: 'data-test-account-security', port: PORT });

  try {
    const register = await request(server.base, '/api/auth/register', {
      method: 'POST',
      body: {
        username: USERNAME,
        password: PASSWORD,
        nickname: '安全测试',
        spaceName: '安全测试空间',
        startDate: '2026-01-01'
      }
    });
    assert(register.status === 201, `注册失败：${register.status} ${JSON.stringify(register.data)}`);
    const cookieA = cookieFrom(register);
    const userId = register.data.user.id;

    const second = await request(server.base, '/api/auth/login', {
      method: 'POST',
      body: { username: USERNAME, password: PASSWORD, remember: true }
    });
    assert(second.status === 200, '第二台设备登录失败');
    const cookieB = cookieFrom(second);
    const oldRemember = second.data.rememberToken;
    assert(oldRemember, '没有返回自动登录 token');
    assert((await request(server.base, '/api/me', { cookie: cookieB })).status === 200, '第二台设备登录态无效');

    const wrongCurrent = await request(server.base, '/api/account/password', {
      method: 'POST',
      cookie: cookieA,
      body: { currentPassword: 'wrongpass', newPassword: NEW_PASSWORD }
    });
    assert(wrongCurrent.status === 403, '错误的当前密码也能改密');

    const shortNew = await request(server.base, '/api/account/password', {
      method: 'POST',
      cookie: cookieA,
      body: { currentPassword: PASSWORD, newPassword: '1234567' }
    });
    assert(shortNew.status === 400, '过短的新密码没有被拒绝');

    const change = await request(server.base, '/api/account/password', {
      method: 'POST',
      cookie: cookieA,
      body: { currentPassword: PASSWORD, newPassword: NEW_PASSWORD, keepRemember: true }
    });
    assert(change.status === 200, `改密失败：${change.status} ${JSON.stringify(change.data)}`);
    const newRemember = change.data.rememberToken;
    assert(newRemember && newRemember !== oldRemember, '改密后没有换发自动登录 token');

    assert((await request(server.base, '/api/me', { cookie: cookieB })).status === 401, '改密后其它设备仍然在线');
    assert((await request(server.base, '/api/me', { cookie: cookieA })).status === 200, '当前设备被错误踢下线');
    assert((await request(server.base, '/api/auth/remember', {
      method: 'POST',
      body: { token: oldRemember }
    })).status === 401, '改密后旧自动登录 token 仍然有效');
    assert((await request(server.base, '/api/auth/remember', {
      method: 'POST',
      body: { token: newRemember }
    })).status === 200, '新自动登录 token 无效');
    assert((await request(server.base, '/api/auth/login', {
      method: 'POST',
      body: { username: USERNAME, password: PASSWORD }
    })).status === 401, '旧密码仍然可以登录');
    assert((await request(server.base, '/api/auth/login', {
      method: 'POST',
      body: { username: USERNAME, password: NEW_PASSWORD }
    })).status === 200, '新密码无法登录');

    const defaultConfig = await request(server.base, '/api/auth/config');
    assert(defaultConfig.data.twoFactorEnabled === false, '两步验证默认不是关闭状态');
    const featureOffSetup = await request(server.base, '/api/account/2fa/setup', {
      method: 'POST',
      cookie: cookieA,
      body: { password: NEW_PASSWORD }
    });
    assert(featureOffSetup.status === 403, '总开关关闭时仍然能获取 2FA 密钥');

    const admin = await request(server.base, '/api/admin/setup', {
      method: 'POST',
      cookie: cookieA,
      body: { password: 'adminpass1' }
    });
    assert(admin.status === 200, '后台密码设置失败');
    const adminCookie = cookieFrom(admin);
    const featureOn = await request(server.base, '/api/admin/site', {
      method: 'POST',
      cookie: adminCookie,
      body: { twoFactorEnabled: true }
    });
    assert(featureOn.status === 200 && featureOn.data.site.twoFactorEnabled === true, '后台无法开启两步验证');
    const enabledConfig = await request(server.base, '/api/auth/config');
    assert(enabledConfig.data.twoFactorEnabled === true, '总开关开启后公开配置没有更新');

    const badSetup = await request(server.base, '/api/account/2fa/setup', {
      method: 'POST',
      cookie: cookieA,
      body: { password: 'wrongpass' }
    });
    assert(badSetup.status === 403, '错误密码也能获取 2FA 密钥');

    const setup = await request(server.base, '/api/account/2fa/setup', {
      method: 'POST',
      cookie: cookieA,
      body: { password: NEW_PASSWORD }
    });
    assert(setup.status === 200 && setup.data.secret, '2FA 密钥生成失败');
    assert(setup.data.otpauth.startsWith('otpauth://totp/'), 'otpauth 链接格式不对');
    const secret = setup.data.secret;

    const badEnable = await request(server.base, '/api/account/2fa/enable', {
      method: 'POST',
      cookie: cookieA,
      body: { code: '000000' }
    });
    assert(badEnable.status === 400, '错误动态码也能开启 2FA');

    const enable = await request(server.base, '/api/account/2fa/enable', {
      method: 'POST',
      cookie: cookieA,
      body: { code: totp(secret) }
    });
    assert(enable.status === 200, '开启 2FA 失败');

    const me = await request(server.base, '/api/me', { cookie: cookieA });
    assert(me.data.user.twoFactorEnabled === true, '/api/me 没有反映 2FA 状态');

    const challenge = await request(server.base, '/api/auth/login', {
      method: 'POST',
      body: { username: USERNAME, password: NEW_PASSWORD }
    });
    assert(challenge.status === 200 && challenge.data.needs2fa === true, '开启 2FA 后登录没有要求动态码');
    assert(!challenge.setCookie, '2FA 未完成就下发了登录 Cookie');

    const badCode = await request(server.base, '/api/auth/login-2fa', {
      method: 'POST',
      body: { challenge: challenge.data.challenge, code: '000000' }
    });
    assert(badCode.status === 401, '错误动态码通过了 2FA 登录');

    const goodCode = await request(server.base, '/api/auth/login-2fa', {
      method: 'POST',
      body: { challenge: challenge.data.challenge, code: totp(secret) }
    });
    assert(goodCode.status === 200, '正确动态码 2FA 登录失败');
    const cookie2fa = cookieFrom(goodCode);
    assert(cookie2fa, '2FA 登录后没有下发 Cookie');

    const featureOff = await request(server.base, '/api/admin/site', {
      method: 'POST',
      cookie: adminCookie,
      body: { twoFactorEnabled: false }
    });
    assert(featureOff.status === 200 && featureOff.data.site.twoFactorEnabled === false, '后台无法关闭两步验证');
    const bypassLogin = await request(server.base, '/api/auth/login', {
      method: 'POST',
      body: { username: USERNAME, password: NEW_PASSWORD }
    });
    assert(bypassLogin.status === 200 && !bypassLogin.data.needs2fa, '总开关关闭后登录仍然要求动态码');
    const offSetup = await request(server.base, '/api/account/2fa/setup', {
      method: 'POST',
      cookie: cookie2fa,
      body: { password: NEW_PASSWORD }
    });
    assert(offSetup.status === 403, '总开关关闭后仍能重新绑定 2FA');
    const featureBackOn = await request(server.base, '/api/admin/site', {
      method: 'POST',
      cookie: adminCookie,
      body: { twoFactorEnabled: true }
    });
    assert(featureBackOn.status === 200, '无法重新开启两步验证');
    const challengeAgain = await request(server.base, '/api/auth/login', {
      method: 'POST',
      body: { username: USERNAME, password: NEW_PASSWORD }
    });
    assert(challengeAgain.status === 200 && challengeAgain.data.needs2fa === true, '重新开启总开关后没有恢复动态码校验');

    const badDisablePassword = await request(server.base, '/api/account/2fa/disable', {
      method: 'POST',
      cookie: cookie2fa,
      body: { password: 'wrongpass', code: totp(secret) }
    });
    assert(badDisablePassword.status === 403, '错误密码也能关闭 2FA');

    const badDisableCode = await request(server.base, '/api/account/2fa/disable', {
      method: 'POST',
      cookie: cookie2fa,
      body: { password: NEW_PASSWORD, code: '000000' }
    });
    assert(badDisableCode.status === 400, '错误动态码也能关闭 2FA');

    const disable = await request(server.base, '/api/account/2fa/disable', {
      method: 'POST',
      cookie: cookie2fa,
      body: { password: NEW_PASSWORD, code: totp(secret) }
    });
    assert(disable.status === 200, '关闭 2FA 失败');

    const plainLogin = await request(server.base, '/api/auth/login', {
      method: 'POST',
      body: { username: USERNAME, password: NEW_PASSWORD }
    });
    assert(plainLogin.status === 200 && !plainLogin.data.needs2fa, '关闭 2FA 后登录仍然要求动态码');

    // 再开启一次，验证后台重置密码会同时解除 2FA
    const setup2 = await request(server.base, '/api/account/2fa/setup', {
      method: 'POST',
      cookie: cookie2fa,
      body: { password: NEW_PASSWORD }
    });
    assert(setup2.status === 200, '第二次生成 2FA 密钥失败');
    const enable2 = await request(server.base, '/api/account/2fa/enable', {
      method: 'POST',
      cookie: cookie2fa,
      body: { code: totp(setup2.data.secret) }
    });
    assert(enable2.status === 200, '第二次开启 2FA 失败');

    const reset = await request(server.base, '/api/admin/reset-password', {
      method: 'POST',
      cookie: adminCookie,
      body: { userId, password: 'resetpass99' }
    });
    assert(reset.status === 200 && reset.data.twoFactorDisabled, '后台重置密码没有解除 2FA');

    const afterReset = await request(server.base, '/api/auth/login', {
      method: 'POST',
      body: { username: USERNAME, password: 'resetpass99' }
    });
    assert(afterReset.status === 200, '后台重置后的新密码无法登录');
    assert(afterReset.data.needs2fa !== true, '后台重置后仍然被 2FA 拦住');
    assert(afterReset.data.user.twoFactorEnabled === false, '后台重置后 2FA 状态没有清除');

    console.log('改密测试通过：旧会话/旧 token 失效，新密码可登录');
    console.log('2FA 测试通过：默认关闭、后台开关、挑战登录、错误码、关闭均符合预期');
    console.log('后台重置测试通过：重置密码会同时解除 2FA');
  } finally {
    await server.stop();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
