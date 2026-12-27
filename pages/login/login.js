const api = require('../../utils/api');
const store = require('../../utils/store');
const date = require('../../utils/date');

const LABELS = {
  login: {
    title: '欢迎回来',
    sub: '登录后继续你们的小宇宙',
    submit: '回到我们的小宇宙'
  },
  create: {
    title: '创建我们的小宇宙',
    sub: '建好后会生成 6 位邀请码，发给 TA 就能住进来',
    submit: '创建我们的小宇宙 💗'
  },
  join: {
    title: '住进 TA 的小宇宙',
    sub: '输入 TA 给你的 6 位邀请码',
    submit: '住进 TA 的小宇宙 ✨'
  },
  twofactor: {
    title: '再确认一下',
    sub: '两步验证已开启，输入验证器里的动态码',
    submit: '确认并进入 💗'
  }
};

Page({
  data: {
    topPad: 40,
    mode: 'login',
    hasUsers: true,
    closed: false,
    requiresSiteCode: false,
    form: {
      username: '',
      password: '',
      nickname: '',
      spaceName: '',
      startDate: '',
      inviteCode: '',
      siteCode: ''
    },
    today: '',
    code: '',
    challenge: '',
    twoFactorUser: '',
    error: '',
    submitting: false,
    showPassword: false,
    brandFeatures: ['📅 纪念日倒数', '📷 恋爱相册', '💌 每日心情', '🌷 愿望清单'],
    panelTitle: LABELS.login.title,
    panelSub: LABELS.login.sub,
    submitText: LABELS.login.submit
  },

  onLoad(options) {
    const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
    const today = date.todayISO();
    const form = Object.assign({}, this.data.form, {
      username: store.getLastUsername(),
      startDate: today
    });
    const invite = options && options.invite ? String(options.invite).toUpperCase().slice(0, 6) : '';
    if (invite) form.inviteCode = invite;
    const mode = invite ? 'join' : 'login';
    const app = getApp();
    const top = Math.max(info.statusBarHeight || 24, (app.globalData && app.globalData.statusBarHeight) || 0) + 12;
    this.setData({
      topPad: top,
      form,
      today,
      mode
    });
    this.applyLabels(mode);
    this.boot(invite);
  },

  async boot(invite) {
    const app = getApp();
    const session = await app.ready();
    if (session) {
      wx.switchTab({ url: '/pages/home/home' });
      return;
    }

    try {
      const config = await api.request('/api/auth/config', { auth: false });
      const closed = config.registrationMode === 'closed';
      const patch = {
        hasUsers: !!config.hasUsers,
        closed,
        requiresSiteCode: !!config.requiresSiteCode
      };
      let mode = this.data.mode;
      if (!config.hasUsers) mode = 'create';
      if (closed && mode === 'create') mode = 'join';
      patch.mode = mode;
      this.setData(patch);
      this.applyLabels(mode);
      if (invite) {
        wx.showToast({ title: '邀请码已填入', icon: 'none' });
      }
    } catch (error) {
      /* 配置拉不到时保持默认登录表单，提交时再提示网络问题 */
    }
  },

  applyLabels(mode) {
    const label = LABELS[mode] || LABELS.login;
    this.setData({
      panelTitle: label.title,
      panelSub: label.sub,
      submitText: label.submit
    });
  },

  browseDemo() {
    wx.switchTab({ url: '/pages/home/home' });
  },

  switchMode(event) {
    const mode = event.currentTarget.dataset.mode;
    if (!mode || mode === this.data.mode) return;
    if (mode === 'create' && this.data.closed) {
      wx.showToast({ title: '站点暂未开放创建新空间', icon: 'none' });
      return;
    }
    this.setData({ mode, error: '' });
    this.applyLabels(mode);
  },

  onInput(event) {
    const field = event.currentTarget.dataset.field;
    if (!field) return;
    this.setData({
      [`form.${field}`]: event.detail.value,
      error: ''
    });
  },

  onCode(event) {
    this.setData({
      code: String(event.detail.value || '').replace(/\D/g, '').slice(0, 6),
      error: ''
    });
  },

  onStartDate(event) {
    this.setData({ 'form.startDate': event.detail.value, error: '' });
  },

  togglePassword() {
    this.setData({ showPassword: !this.data.showPassword });
  },

  cancelTwoFactor() {
    this.setData({
      mode: 'login',
      code: '',
      challenge: '',
      twoFactorUser: '',
      error: '',
      submitting: false
    });
    this.applyLabels('login');
  },

  fail(message) {
    this.setData({ error: message, submitting: false });
    wx.showToast({ title: message, icon: 'none' });
  },

  async submit() {
    if (this.data.submitting) return;
    const mode = this.data.mode;
    const form = this.data.form;
    const username = String(form.username || '').trim();
    const password = String(form.password || '');
    const nickname = String(form.nickname || '').trim();
    const inviteCode = String(form.inviteCode || '').trim().toUpperCase();
    const siteCode = String(form.siteCode || '').trim().toUpperCase();

    if (mode === 'twofactor') {
      if (!/^\d{6}$/.test(this.data.code)) return this.fail('请输入 6 位动态验证码');
    } else if (!username || !password) {
      return this.fail('用户名和密码都要填哦');
    } else if (mode !== 'login' && !nickname) {
      return this.fail('给自己起个昵称吧');
    } else if (mode === 'join' && !inviteCode) {
      return this.fail('邀请码不能为空');
    } else if (mode === 'create' && this.data.requiresSiteCode && !siteCode) {
      return this.fail('创建新空间需要站长提供的创建码');
    }

    this.setData({ submitting: true, error: '' });

    try {
      let result;
      if (mode === 'twofactor') {
        result = await api.request('/api/auth/login-2fa', {
          method: 'POST',
          auth: false,
          data: {
            challenge: this.data.challenge,
            code: this.data.code,
            remember: true
          }
        });
      } else if (mode === 'login') {
        result = await api.request('/api/auth/login', {
          method: 'POST',
          auth: false,
          data: { username, password, remember: true }
        });
      } else if (mode === 'join') {
        result = await api.request('/api/auth/register', {
          method: 'POST',
          auth: false,
          data: {
            username,
            password,
            nickname,
            inviteCode,
            remember: true
          }
        });
      } else {
        result = await api.request('/api/auth/register', {
          method: 'POST',
          auth: false,
          data: {
            username,
            password,
            nickname,
            spaceName: String(form.spaceName || '').trim(),
            startDate: form.startDate || this.data.today,
            siteCode,
            remember: true
          }
        });
      }

      if (result.needs2fa) {
        this.setData({
          mode: 'twofactor',
          challenge: result.challenge,
          twoFactorUser: username,
          code: '',
          submitting: false
        });
        this.applyLabels('twofactor');
        return;
      }

      this.finish(result, mode, username);
    } catch (error) {
      const message = error.status === 429 && error.retryAfter
        ? `${error.message}（${error.retryAfter} 秒后再试）`
        : error.message;
      this.setData({ submitting: false, error: message });
    }
  },

  finish(result, mode, username) {
    if (!result || !result.sessionToken) {
      this.setData({
        submitting: false,
        error: '服务端版本过旧，请先部署新版 server.js 再登录'
      });
      return;
    }
    const app = getApp();
    app.setSession(result);
    store.setLastUsername(username);
    app.reportClient();
    this.setData({ submitting: false, error: '' });
    const title = mode === 'login' || mode === 'twofactor'
      ? '欢迎回来 💗'
      : mode === 'join'
        ? '住进来啦，欢迎你 💗'
        : '你们的小宇宙建好啦 🎉';
    wx.showToast({ title, icon: 'none', duration: 1600 });
    setTimeout(() => {
      wx.switchTab({ url: '/pages/home/home' });
    }, 450);
  }
});
