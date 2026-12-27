const api = require('../../utils/api');
const date = require('../../utils/date');
const media = require('../../utils/media');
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
    dayNo: 0,
    since: '',
    stats: { photos: 0, notes: 0, todos: 0, todosDone: 0, dates: 0 },
    photos: [],
    notes: [],
    todos: [],
    next: null,
    sideDates: [],
    elapsed: [],
    hasDates: false,
    todoPct: 0,
    todoInput: '',
    footText: ''
  },

  onLoad() {
    this.setData({ statusBarHeight: getApp().globalData.statusBarHeight || 24 });
  },

  onPageScroll(e) {
    const y = e.scrollTop || 0;
    const value = y < 6 ? 0 : Math.min(1, (y - 6) / 34);
    const rounded = Math.round(value * 10) / 10;
    if (rounded !== this.data.topScrim) this.setData({ topScrim: rounded });
  },

  onShow() {
    const tabBar = this.getTabBar && this.getTabBar();
    if (tabBar) tabBar.setData({ selected: 0 });
    const app = getApp();
    const session = app.globalData.session;
    if (session) this.syncSession(session);
    this.load();
  },

  onPullDownRefresh() {
    this.load().finally(() => wx.stopPullDownRefresh());
  },

  syncSession(session) {
    if (!session) return;
    const pic = (url) => {
      if (!url) return '';
      return (this._mediaMap && this._mediaMap[url]) || api.assetUrl(url);
    };
    this.setData({
      user: session.user
        ? Object.assign({}, session.user, { avatarUrl: pic(session.user.avatarUrl) })
        : null,
      partner: session.partner
        ? Object.assign({}, session.partner, { avatarUrl: pic(session.partner.avatarUrl) })
        : null,
      space: session.space || null
    });
  },

  async load() {
    if (this._loading) return;
    const app = getApp();
    const session = await app.sessionOrGuest();
    if (!session) {
      this.loadDemo();
      return;
    }
    this._loading = true;

    if (!this._loaded) this.setData({ loading: true });
    this.setData({ error: '', guest: false });

    try {
      const home = await api.get('/api/home');
      app.setSession({ space: home.space, partner: home.partner });
      const space = home.space;
      const days = date.daysTogether(space.startDate);
      const dayNo = days >= 0 ? days + 1 : 0;
      const dates = home.dates || [];
      const homeDates = dates.filter((item) => item.showOnHome !== false);
      const upcoming = homeDates
        .filter((item) => item.countMode !== 'elapsed')
        .map((item) => {
          const nextDate = date.nextOccurrence(item.date, item.repeat);
          return Object.assign({}, item, {
            nextDate,
            days: date.daysFromToday(nextDate)
          });
        })
        .filter((item) => item.days >= 0)
        .sort((a, b) => a.days - b.days);

      const top = upcoming[0];
      const next = top
        ? {
            id: top.id,
            title: top.title,
            emoji: top.emoji,
            days: top.days,
            dateText: `${date.fmtDot(top.nextDate)} · ${date.weekdayCN(top.nextDate)}`
          }
        : null;

      const sideDates = upcoming.slice(1, 3).map((item) => ({
        id: item.id,
        title: item.title,
        emoji: item.emoji,
        label: item.days === 0 ? '今天' : `${item.days} 天后`
      }));

      const elapsed = homeDates
        .filter((item) => item.countMode === 'elapsed')
        .map((item) => {
          const diff = date.daysFromToday(date.parseDate(item.date));
          const elapsedDays = Math.max(0, -diff) + (item.includeStartDay ? 1 : 0);
          return Object.assign({}, item, { elapsedDays, future: diff > 0 });
        })
        .filter((item) => !item.future)
        .sort((a, b) => a.elapsedDays - b.elapsedDays)
        .slice(0, 3)
        .map((item) => ({
          id: item.id,
          title: item.title,
          emoji: item.emoji,
          label: item.elapsedDays === 0 ? '今天' : `已经 ${item.elapsedDays} 天`
        }));

      const stats = home.stats || {};
      const todoPct = stats.todos ? Math.round((stats.todosDone / stats.todos) * 100) : 0;
      const rawPhotos = home.photos || [];
      const rawNotes = home.notes || [];
      const signed = await media.signAll([
        session.user && session.user.avatarUrl,
        home.partner && home.partner.avatarUrl,
        ...rawPhotos.map((item) => item.url),
        ...rawNotes.map((item) => item.avatarUrl)
      ]);
      this._mediaMap = signed;
      const pic = (url) => (url && signed[url]) || api.assetUrl(url);
      const footText = home.partner
        ? `${session.user.nickname} 和 ${home.partner.nickname} · 数据只属于我们`
        : `${session.user.nickname} · 数据只属于我们`;

      this.setData({
        loading: false,
        user: Object.assign({}, session.user, {
          avatarUrl: pic(session.user && session.user.avatarUrl)
        }),
        partner: home.partner
          ? Object.assign({}, home.partner, { avatarUrl: pic(home.partner.avatarUrl) })
          : null,
        space,
        days,
        dayNo,
        since: date.fmtDot(space.startDate),
        stats,
        photos: rawPhotos.map((item) =>
          Object.assign({}, item, {
            url: pic(item.url),
            shortDate: item.takenOn
              ? `${Number(item.takenOn.slice(5, 7))}.${Number(item.takenOn.slice(8, 10))}`
              : ''
          })
        ),
        notes: rawNotes.map((item) =>
          Object.assign({}, item, {
            avatarUrl: pic(item.avatarUrl),
            time: date.relTime(item.createdAt)
          })
        ),
        todos: home.todos || [],
        next,
        sideDates,
        elapsed,
        hasDates: dates.length > 0,
        todoPct,
        footText
      });
      app.globalData.homeDirty = false;
      this._loaded = true;
    } catch (error) {
      if (error.status === 401) return;
      this.setData({ loading: false, error: error.message });
    } finally {
      this._loading = false;
    }
  },

  retry() {
    this.load();
  },

  loadDemo() {
    this._mediaMap = {};
    this._loaded = true;
    this.setData(Object.assign({ loading: false, error: '', guest: true, todoInput: '' }, demo.home()));
  },

  needLogin() {
    if (!this.data.guest) return false;
    wx.showModal({
      title: '这是演示数据',
      content: '登录后才能添加或修改你们自己的内容。',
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

  reload() {
    this.load();
  },

  goAlbum() {
    wx.switchTab({ url: '/pages/album/album' });
  },

  goDates() {
    wx.switchTab({ url: '/pages/dates/dates' });
  },

  goAddDate() {
    if (this.needLogin()) return;
    wx.navigateTo({ url: '/pages/date-edit/date-edit' });
  },

  goNotes() {
    getApp().globalData.notesTab = 'notes';
    wx.switchTab({ url: '/pages/notes/notes' });
  },

  goTodos() {
    getApp().globalData.notesTab = 'todos';
    wx.switchTab({ url: '/pages/notes/notes' });
  },

  goMe() {
    wx.switchTab({ url: '/pages/me/me' });
  },

  previewPhoto(event) {
    const index = Number(event.currentTarget.dataset.index) || 0;
    const urls = this.data.photos.map((item) => item.url);
    if (!urls.length) return;
    wx.previewImage({ urls, current: urls[index] });
  },

  onTodoInput(event) {
    this.setData({ todoInput: event.detail.value });
  },

  async addTodo() {
    if (this.needLogin()) return;
    const content = String(this.data.todoInput || '').trim();
    if (!content) return;
    try {
      await api.post('/api/todos', { content });
      this.setData({ todoInput: '' });
      wx.showToast({ title: '记下啦 🌷', icon: 'none' });
      getApp().markDirty({ home: true });
      this.load(true);
    } catch (error) {
      wx.showToast({ title: error.message, icon: 'none' });
    }
  },

  async toggleTodo(event) {
    if (this.needLogin()) return;
    const id = event.currentTarget.dataset.id;
    if (!id) return;
    try {
      await api.patch(`/api/todos/${id}`, { done: true });
      wx.showToast({ title: '又完成一件 💗', icon: 'none' });
      getApp().markDirty({ home: true });
      this.load(true);
    } catch (error) {
      wx.showToast({ title: error.message, icon: 'none' });
    }
  }
});
