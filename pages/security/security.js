const api = require('../../utils/api');

Page({
  data: {
    loading: true,
    error: '',
    user: null,
    twoFactorAvailable: false,
    twoFactorEnabled: false,
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
    savingPassword: false,
    sheetType: '',
    setupStep: 'password',
    setupPassword: '',
    setupSecret: '',
    setupPretty: '',
    setupCode: '',
    otpauth: '',
    setting2fa: false,
    disablePassword: '',
    disableCode: ''
  },

  onLoad() {
    this.load();
  },

  onPullDownRefresh() {
    this.load().finally(() => wx.stopPullDownRefresh());
  },

  async load() {
    const app = getApp();
    const session = await app.requireLogin();
    if (!session) return;
    try {
      const [me, config] = await Promise.all([
        api.get('/api/me'),
        api.request('/api/auth/config', { auth: false })
      ]);
      app.setSession(me);
      this.setData({
        loading: false,
        error: '',
        user: me.user,
        twoFactorAvailable: !!config.twoFactorEnabled,
        twoFactorEnabled: !!(me.user && me.user.twoFactorEnabled)
      });
    } catch (error) {
      if (error.status === 401) return;
      this.setData({ loading: false, error: error.message });
    }
  },

  retry() {
    this.load();
  },

  /* ---------------------------------------------------------- 改密码 */

  onPasswordField(event) {
    const field = event.currentTarget.dataset.field;
    if (!field) return;
    this.setData({ [field]: event.detail.value });
  },

  async savePassword() {
    if (this.data.savingPassword) return;
    const currentPassword = this.data.currentPassword;
    const newPassword = this.data.newPassword;
    const confirmPassword = this.data.confirmPassword;
    if (!currentPassword) return this.toast('先输入当前密码');
    if (newPassword.length < 8) return this.toast('新密码至少 8 位');
    if (newPassword === currentPassword) return this.toast('新密码不能和当前密码一样');
    if (newPassword !== confirmPassword) return this.toast('两次输入的新密码不一样');

    this.setData({ savingPassword: true });
    try {
      const res = await api.post('/api/account/password', {
        currentPassword,
        newPassword,
        keepRemember: true
      });
      getApp().setSession({ rememberToken: res.rememberToken || '' });
      this.setData({
        savingPassword: false,
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
      });
      wx.showToast({ title: '密码已更新', icon: 'none' });
    } catch (error) {
      this.setData({ savingPassword: false });
      this.toast(error.message);
    }
  },

  /* ---------------------------------------------------------- 两步验证 */

  startSetup() {
    if (!this.data.twoFactorAvailable) return this.toast('站长暂未开启两步验证');
    this.setData({
      sheetType: 'setup',
      setupStep: 'password',
      setupPassword: '',
      setupSecret: '',
      setupPretty: '',
      setupCode: '',
      otpauth: ''
    });
  },

  startDisable() {
    this.setData({
      sheetType: 'disable',
      disablePassword: '',
      disableCode: ''
    });
  },

  closeSheet() {
    if (this.data.setting2fa) return;
    this.setData({ sheetType: '' });
  },

  onSetupPassword(event) {
    this.setData({ setupPassword: event.detail.value });
  },

  onSetupCode(event) {
    this.setData({
      setupCode: String(event.detail.value || '').replace(/\D/g, '').slice(0, 6)
    });
  },

  onDisablePassword(event) {
    this.setData({ disablePassword: event.detail.value });
  },

  onDisableCode(event) {
    this.setData({
      disableCode: String(event.detail.value || '').replace(/\D/g, '').slice(0, 6)
    });
  },

  async submitSetupPassword() {
    if (this.data.setting2fa) return;
    if (!this.data.setupPassword) return this.toast('先输入当前密码');
    this.setData({ setting2fa: true });
    try {
      const res = await api.post('/api/account/2fa/setup', {
        password: this.data.setupPassword
      });
      this.setData({
        setting2fa: false,
        setupStep: 'secret',
        setupSecret: res.secret,
        setupPretty: res.secretPretty,
        otpauth: res.otpauth
      });
    } catch (error) {
      this.setData({ setting2fa: false });
      this.toast(error.message);
    }
  },

  copySecret() {
    if (!this.data.setupSecret) return;
    wx.setClipboardData({
      data: this.data.setupSecret,
      success() {
        wx.showToast({ title: '密钥已复制', icon: 'none' });
      }
    });
  },

  copyOtpAuth() {
    if (!this.data.otpauth) return;
    wx.setClipboardData({
      data: this.data.otpauth,
      success() {
        wx.showToast({ title: 'otpauth 已复制', icon: 'none' });
      }
    });
  },

  async enableTwoFactor() {
    if (this.data.setting2fa) return;
    if (!/^\d{6}$/.test(this.data.setupCode)) return this.toast('请输入 6 位动态验证码');
    this.setData({ setting2fa: true });
    try {
      await api.post('/api/account/2fa/enable', { code: this.data.setupCode });
      this.setData({
        setting2fa: false,
        sheetType: '',
        twoFactorEnabled: true
      });
      getApp().setSession({ user: Object.assign({}, this.data.user, { twoFactorEnabled: true }) });
      this.setData({ user: Object.assign({}, this.data.user, { twoFactorEnabled: true }) });
      wx.showToast({ title: '两步验证已开启 🔐', icon: 'none' });
    } catch (error) {
      this.setData({ setting2fa: false });
      this.toast(error.message);
    }
  },

  async disableTwoFactor() {
    if (this.data.setting2fa) return;
    if (!this.data.disablePassword) return this.toast('输入当前密码');
    if (!/^\d{6}$/.test(this.data.disableCode)) return this.toast('请输入 6 位动态验证码');
    this.setData({ setting2fa: true });
    try {
      await api.post('/api/account/2fa/disable', {
        password: this.data.disablePassword,
        code: this.data.disableCode
      });
      const user = Object.assign({}, this.data.user, { twoFactorEnabled: false });
      this.setData({ setting2fa: false, sheetType: '', twoFactorEnabled: false, user });
      getApp().setSession({ user });
      wx.showToast({ title: '两步验证已关闭', icon: 'none' });
    } catch (error) {
      this.setData({ setting2fa: false });
      this.toast(error.message);
    }
  },

  toast(message) {
    wx.showToast({ title: message, icon: 'none' });
  }
});
