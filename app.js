const api = require('./utils/api');
const store = require('./utils/store');

App({
  globalData: {
    user: null,
    space: null,
    partner: null,
    storage: null,
    security: null,
    session: null,
    sessionReady: null,
    launchAt: 0,
    notesTab: '',
    homeDirty: true,
    albumDirty: true,
    datesDirty: true
  },

  onLaunch() {
    this.globalData.launchAt = Date.now();
    const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
    let top = (info.statusBarHeight || 24) + 44;
    try {
      const menu = wx.getMenuButtonBoundingClientRect();
      if (menu && menu.bottom) top = menu.bottom;
    } catch (error) {
      /* 部分旧基础库没有胶囊信息 */
    }
    this.globalData.statusBarHeight = top;
    api.setSessionListener((session) => this.applySession(session));
    this.applySession(store.getSession());
    this.globalData.sessionReady = this.restoreSession();
  },

  applySession(session) {
    const g = this.globalData;
    g.session = session || null;
    g.user = (session && session.user) || null;
    g.space = (session && session.space) || null;
    g.partner = (session && session.partner) || null;
    g.storage = (session && session.storage) || null;
    g.security = (session && session.security) || null;
  },

  async restoreSession() {
    const cached = store.getSession();
    if (cached && cached.sessionToken) {
      try {
        const me = await api.get('/api/me');
        const session = store.merge(me);
        this.applySession(session);
        this.reportClient();
        return session;
      } catch (error) {
        if (error.status === 401) {
          store.clear();
          this.applySession(null);
          return null;
        }
        // 断网时先用本地缓存打开，页面自己会提示刷新失败
        this.reportClient();
        return cached;
      }
    }
    if (cached && cached.rememberToken) {
      try {
        const session = await api.remember(cached.rememberToken);
        this.applySession(session);
        this.reportClient();
        return session;
      } catch (error) {
        store.clear();
        this.applySession(null);
      }
    }
    return null;
  },

  async ready() {
    if (this.globalData.sessionReady) await this.globalData.sessionReady;
    return this.globalData.session;
  },

  async sessionOrGuest() {
    const session = await this.ready();
    if (!session || !session.user || !session.sessionToken) return null;
    return session;
  },

  async requireLogin() {
    const session = await this.ready();
    if (!session || !session.user || !session.sessionToken) {
      wx.reLaunch({ url: '/pages/login/login' });
      return null;
    }
    return session;
  },

  setSession(payload) {
    const session = store.merge(payload);
    this.applySession(session);
    return session;
  },

  clearSession() {
    store.clear();
    this.applySession(null);
  },

  markDirty(flags = {}) {
    const g = this.globalData;
    if (flags.home !== false) g.homeDirty = true;
    if (flags.album) g.albumDirty = true;
    if (flags.dates) g.datesDirty = true;
  },

  reportClient() {
    if (this._reportedClient) return;
    this._reportedClient = true;
    const info = wx.getDeviceInfo ? wx.getDeviceInfo() : wx.getSystemInfoSync();
    const system = info.system || '';
    const version = (system.match(/([\d.]+)/) || [])[1] || '';
    api
      .post('/api/device-hint', {
        model: info.model || '',
        platform: info.platform || '',
        platformVersion: version,
        architecture: info.abi || '',
        bitness: ''
      })
      .catch(() => {});
    api.post('/api/app-open', {}).catch(() => {});
  }
});
