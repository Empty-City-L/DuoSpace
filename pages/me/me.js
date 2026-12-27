const api = require('../../utils/api');
const store = require('../../utils/store');
const date = require('../../utils/date');
const format = require('../../utils/format');
const media = require('../../utils/media');
const image = require('../../utils/image');
const config = require('../../config');
const demo = require('../../utils/demo');

Page({
  data: {
    statusBarHeight: 24,
    topScrim: 0,
    loading: true,
    guest: false,
    error: '',
    user: null,
    partner: null,
    space: null,
    days: 0,
    since: '',
    inviteCode: '',
    inviteLink: '',
    storageText: '',
    storagePct: 0,
    userAvatar: '',
    partnerAvatar: '',
    emojis: format.AVATARS,
    twoFactorEnabled: false,
    profileOpen: false,
    profileForm: { nickname: '', avatar: '🐰', avatarImage: '' },
    avatarPreview: '',
    avatarDirty: false,
    savingProfile: false,
    spaceOpen: false,
    spaceForm: { name: '', startDate: '' },
    savingSpace: false,
    welcomeOpen: false,
    welcome: { to: '', from: '', title: '', message: '' },
    welcomeUrl: '',
    welcomeLoaded: false,
    welcomeLoading: false,
    savingWelcome: false,
    themeOpen: false,
    bgPreset: 'rose',
    bgPresetName: '樱粉',
    bgPresets: [
      { key: 'rose', name: '樱粉', bg: 'linear-gradient(135deg,#fff1f6,#ffe3ef 36%,#f3e8ff 70%,#eaf1ff)' },
      { key: 'lilac', name: '紫雾', bg: 'linear-gradient(135deg,#fcf5ff,#f2e6ff 36%,#e8e9ff 70%,#f9f1ff)' },
      { key: 'ocean', name: '海盐', bg: 'linear-gradient(135deg,#f3fbff,#e2f4ff 36%,#e7eaff 70%,#f6fbff)' },
      { key: 'peach', name: '蜜桃', bg: 'linear-gradient(135deg,#fff8f2,#ffe9dd 36%,#ffe2ee 70%,#f2e9ff)' },
      { key: 'moon', name: '月白', bg: 'linear-gradient(135deg,#fbfaff,#f3f0ff 36%,#edf1ff 70%,#fff8fb)' }
    ],
    today: date.todayISO(),
    version: config.version,
    baseUrl: config.baseUrl
  },

  onLoad() {
    this.setData({ statusBarHeight: getApp().globalData.statusBarHeight || 24 });
    this.loadTheme();
    if (wx.showShareMenu) {
      wx.showShareMenu({ withShareTicket: false, menus: ['shareAppMessage', 'shareTimeline'] });
    }
  },

  onPageScroll(e) {
    const y = e.scrollTop || 0;
    const value = y < 6 ? 0 : Math.min(1, (y - 6) / 34);
    const rounded = Math.round(value * 10) / 10;
    if (rounded !== this.data.topScrim) this.setData({ topScrim: rounded });
  },

  onShow() {
    const tabBar = this.getTabBar && this.getTabBar();
    if (tabBar) tabBar.setData({ selected: 4 });
    this.loadTheme();
    this.load(false);
  },

  onPullDownRefresh() {
    this.load(true).finally(() => wx.stopPullDownRefresh());
  },

  async load(force) {
    const app = getApp();
    const session = await app.sessionOrGuest();
    if (!session) {
      this.loadDemo();
      return;
    }

    try {
      const me = await api.get('/api/me');
      app.setSession(me);
      const signed = await media.signAll([
        me.user && me.user.avatarUrl,
        me.partner && me.partner.avatarUrl
      ]);
      const storage = me.storage || {};
      const userAvatar = me.user && me.user.avatarUrl
        ? signed[me.user.avatarUrl] || api.assetUrl(me.user.avatarUrl)
        : '';
      const partnerAvatar = me.partner && me.partner.avatarUrl
        ? signed[me.partner.avatarUrl] || api.assetUrl(me.partner.avatarUrl)
        : '';

      this.setData({
        loading: false,
        error: '',
        guest: false,
        user: me.user,
        partner: me.partner,
        space: me.space,
        days: date.daysTogether(me.space && me.space.startDate),
        since: date.fmtDot(me.space && me.space.startDate),
        inviteCode: (me.space && me.space.inviteCode) || '',
        inviteLink: me.space
          ? `${api.getBaseUrl()}/for/${me.space.inviteCode}`
          : '',
        storageText: storage.quotaBytes
          ? `${format.fmtStorage(storage.usedBytes)} / ${format.fmtStorage(storage.quotaBytes)}`
          : '',
        storagePct: Math.max(0, Math.min(100, Number(storage.percent) || 0)),
        userAvatar,
        partnerAvatar,
        twoFactorEnabled: !!(me.user && me.user.twoFactorEnabled),
        'profileForm.nickname': (me.user && me.user.nickname) || '',
        'profileForm.avatar': (me.user && me.user.avatar) || '🐰',
        'spaceForm.name': (me.space && me.space.name) || '',
        'spaceForm.startDate': (me.space && me.space.startDate) || ''
      });
      this._loaded = true;
    } catch (error) {
      if (error.status === 401) return;
      if (!this._loaded) this.setData({ loading: false, error: error.message });
      else wx.showToast({ title: error.message, icon: 'none' });
    }
  },

  retry() {
    this.load(true);
  },

  loadDemo() {
    this._loaded = true;
    this.setData(Object.assign({ loading: false, error: '', guest: true }, demo.me()));
  },

  needLogin() {
    if (!this.data.guest) return false;
    wx.showModal({
      title: '这是演示数据',
      content: '登录后才能修改资料、空间和安全设置。',
      confirmText: '去登录',
      cancelText: '先看看',
      success: (res) => {
        if (res.confirm) wx.navigateTo({ url: '/pages/login/login' });
      }
    });
    return true;
  },

  goLogin() {
    wx.navigateTo({ url: '/pages/login/login' });
  },

  loadTheme() {
    let key = 'rose';
    try {
      key = wx.getStorageSync('cs_bg_preset') || 'rose';
    } catch (error) {
      key = 'rose';
    }
    const preset = this.data.bgPresets.find((item) => item.key === key) || this.data.bgPresets[0];
    this.setData({ bgPreset: preset.key, bgPresetName: preset.name });
  },

  openTheme() {
    this.loadTheme();
    this.setData({ themeOpen: true });
  },

  closeTheme() {
    this.setData({ themeOpen: false });
  },

  pickBg(event) {
    const key = event.currentTarget.dataset.key;
    const preset = this.data.bgPresets.find((item) => item.key === key);
    if (!preset) return;
    try {
      wx.setStorageSync('cs_bg_preset', key);
    } catch (error) {
      /* ignore */
    }
    this.setData({ bgPreset: key, bgPresetName: preset.name, themeOpen: false });
    const scene = this.selectComponent('#app-scene');
    if (scene) scene.setPreset(key);
    wx.showToast({ title: `背景换成${preset.name}`, icon: 'none' });
  },

  /* ---------------------------------------------------------- 资料 */

  openProfile() {
    if (this.needLogin()) return;
    const user = this.data.user;
    if (!user) return;
    this.setData({
      profileOpen: true,
      avatarPreview: this.data.userAvatar,
      avatarDirty: false,
      'profileForm.nickname': user.nickname || '',
      'profileForm.avatar': user.avatar || '🐰',
      'profileForm.avatarImage': ''
    });
  },

  closeProfile() {
    if (this.data.savingProfile) return;
    this.setData({ profileOpen: false });
  },

  onProfileNickname(event) {
    this.setData({ 'profileForm.nickname': event.detail.value });
  },

  pickAvatarEmoji(event) {
    const emoji = event.currentTarget.dataset.emoji;
    this.setData({
      'profileForm.avatar': emoji,
      'profileForm.avatarImage': '',
      avatarPreview: '',
      avatarDirty: true
    });
  },

  async chooseAvatarPhoto() {
    if (this.needLogin()) return;
    try {
      const paths = await image.chooseMedia(1);
      if (!paths.length) return;
      this.setData({
        'profileForm.avatarImage': paths[0],
        avatarPreview: paths[0],
        avatarDirty: true
      });
    } catch (error) {
      if (!/cancel/i.test(error.errMsg || '')) {
        wx.showToast({ title: error.message || '选择照片失败', icon: 'none' });
      }
    }
  },

  async saveProfile() {
    if (this.needLogin()) return;
    if (this.data.savingProfile) return;
    const nickname = String(this.data.profileForm.nickname || '').trim();
    if (!nickname) {
      wx.showToast({ title: '昵称不能为空', icon: 'none' });
      return;
    }

    this.setData({ savingProfile: true });
    try {
      const body = {
        nickname,
        avatar: this.data.profileForm.avatar || '🐰'
      };
      if (this.data.avatarDirty) {
        body.avatarImage = this.data.profileForm.avatarImage
          ? await image.toAvatarDataUrl(this.data.profileForm.avatarImage)
          : '';
      }
      const res = await api.patch('/api/profile', body);
      getApp().setSession({ user: res.user, storage: res.storage });
      getApp().markDirty({ home: true, album: true });
      this.setData({ savingProfile: false, profileOpen: false, avatarDirty: false });
      wx.showToast({ title: '改好啦', icon: 'none' });
      this.load(true);
    } catch (error) {
      this.setData({ savingProfile: false });
      wx.showToast({ title: error.message, icon: 'none' });
    }
  },

  /* ---------------------------------------------------------- 空间 */

  openSpace() {
    if (this.needLogin()) return;
    const space = this.data.space;
    if (!space) return;
    this.setData({
      spaceOpen: true,
      'spaceForm.name': space.name,
      'spaceForm.startDate': space.startDate
    });
  },

  closeSpace() {
    if (this.data.savingSpace) return;
    this.setData({ spaceOpen: false });
  },

  onSpaceName(event) {
    this.setData({ 'spaceForm.name': event.detail.value });
  },

  onSpaceDate(event) {
    this.setData({ 'spaceForm.startDate': event.detail.value });
  },

  async saveSpace() {
    if (this.needLogin()) return;
    if (this.data.savingSpace) return;
    const name = String(this.data.spaceForm.name || '').trim();
    const startDate = this.data.spaceForm.startDate;
    if (!name) {
      wx.showToast({ title: '空间名字不能为空', icon: 'none' });
      return;
    }
    if (!startDate) {
      wx.showToast({ title: '选一个在一起的日子', icon: 'none' });
      return;
    }
    this.setData({ savingSpace: true });
    try {
      const res = await api.patch('/api/space', { name, startDate });
      getApp().setSession({ space: res.space });
      getApp().markDirty({ home: true, dates: true });
      this.setData({ savingSpace: false, spaceOpen: false });
      wx.showToast({ title: '空间设置已更新', icon: 'none' });
      this.load(true);
    } catch (error) {
      this.setData({ savingSpace: false });
      wx.showToast({ title: error.message, icon: 'none' });
    }
  },

  copyInvite() {
    if (this.needLogin()) return;
    if (!this.data.inviteCode) return;
    const text = `我在「${this.data.space.name}」等你 💗\n邀请码：${this.data.inviteCode}\n${this.data.inviteLink}`;
    wx.setClipboardData({
      data: text,
      success() {
        wx.showToast({ title: '邀请文案已复制', icon: 'none' });
      }
    });
  },

  /* ---------------------------------------------------------- 专属邀请页 */

  async openWelcome() {
    if (this.needLogin()) return;
    this.setData({ welcomeOpen: true });
    if (this.data.welcomeLoaded || this.data.welcomeLoading) return;
    this.setData({ welcomeLoading: true });
    try {
      const res = await api.get('/api/welcome-page');
      this.setData({
        welcomeLoading: false,
        welcomeLoaded: true,
        welcome: {
          to: res.page.to || '',
          from: res.page.from || '',
          title: res.page.title || '',
          message: res.page.message || ''
        },
        welcomeUrl: res.url,
        inviteCode: res.inviteCode || this.data.inviteCode
      });
    } catch (error) {
      this.setData({ welcomeLoading: false });
      wx.showToast({ title: error.message, icon: 'none' });
    }
  },

  closeWelcome() {
    if (this.data.savingWelcome) return;
    this.setData({ welcomeOpen: false });
  },

  onWelcomeField(event) {
    const field = event.currentTarget.dataset.field;
    if (!field) return;
    this.setData({ [`welcome.${field}`]: event.detail.value });
  },

  async saveWelcome() {
    if (this.needLogin()) return;
    if (this.data.savingWelcome) return;
    this.setData({ savingWelcome: true });
    try {
      const res = await api.post('/api/welcome-page', this.data.welcome);
      this.setData({
        savingWelcome: false,
        welcomeUrl: res.url,
        welcomeLoaded: true
      });
      wx.showToast({ title: '专属页已保存', icon: 'none' });
    } catch (error) {
      this.setData({ savingWelcome: false });
      wx.showToast({ title: error.message, icon: 'none' });
    }
  },

  copyWelcomeLink() {
    if (this.needLogin()) return;
    if (!this.data.welcomeUrl) return;
    wx.setClipboardData({
      data: this.data.welcomeUrl,
      success() {
        wx.showToast({ title: '链接已复制', icon: 'none' });
      }
    });
  },

  openWelcomePage() {
    if (this.needLogin()) return;
    const code = this.data.inviteCode || (this.data.space && this.data.space.inviteCode);
    if (!code) return;
    wx.navigateTo({
      url: `/pages/welcome/welcome?code=${encodeURIComponent(code)}`
    });
  },

  /* ---------------------------------------------------------- 其它 */

  goLetters() {
    if (this.needLogin()) return;
    wx.navigateTo({ url: '/pages/letter/letter' });
  },

  goSecurity() {
    if (this.needLogin()) return;
    wx.navigateTo({ url: '/pages/security/security' });
  },

  about() {
    wx.showModal({
      title: '恋语轻记',
      content: `版本 ${config.version}\n只属于两个人的小宇宙：纪念日、相册、留言和清单。\n数据保存在我们自己的服务器上，只有你们两个人能打开。\n\n${config.baseUrl}`,
      showCancel: false,
      confirmText: '知道啦'
    });
  },

  logout() {
    if (this.needLogin()) return;
    wx.showModal({
      title: '要离开一下吗？',
      content: '退出后需要重新登录，回忆都还在服务器里。',
      confirmText: '退出登录',
      confirmColor: '#c94b62',
      success: (modal) => {
        if (!modal.confirm) return;
        this.doLogout();
      }
    });
  },

  async doLogout() {
    const session = store.getSession();
    try {
      await api.post('/api/auth/logout', { token: (session && session.rememberToken) || '' });
    } catch (error) {
      /* 即使请求失败也把本地登录态清掉 */
    }
    getApp().clearSession();
    wx.reLaunch({ url: '/pages/login/login' });
  },

  onShareAppMessage() {
    const space = this.data.space;
    const inviteCode = this.data.inviteCode;
    return {
      title: space
        ? `来「${space.name}」和我一起记录我们的日子吧 💗`
        : '恋语轻记 · 只属于两个人的小宇宙',
      path: inviteCode
        ? `/pages/login/login?invite=${inviteCode}`
        : '/pages/login/login'
    };
  },

  onShareTimeline() {
    const space = this.data.space;
    return {
      title: space
        ? `来「${space.name}」和我一起记录我们的日子吧 💗`
        : '恋语轻记 · 只属于两个人的小宇宙'
    };
  }
});
