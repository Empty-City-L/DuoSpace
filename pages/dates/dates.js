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
    grid: [],
    gridLeft: [],
    gridRight: [],
    total: 0,
    daysTogether: 0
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
    if (tabBar) tabBar.setData({ selected: 2 });
    this.load();
  },

  onPullDownRefresh() {
    this.load().finally(() => wx.stopPullDownRefresh());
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
      const data = await api.get('/api/dates');
      const rawDates = data.dates || [];
      const signed = await media.signAll(rawDates.map((item) => item.photoUrl));
      const dates = rawDates.map((item, index) => this.decorate(item, signed, index));
      const grid = dates.slice().sort((a, b) => {
        if (a.group !== b.group) return a.group === 'countdown' ? -1 : 1;
        if (a.group === 'countdown') return a.order - b.order;
        return a.diff - b.diff;
      });
      const { left, right } = this.splitColumns(grid);

      this.setData({
        loading: false,
        grid,
        gridLeft: left,
        gridRight: right,
        total: dates.length,
        daysTogether: date.daysTogether(data.startDate || (session.space && session.space.startDate))
      });
      app.globalData.datesDirty = false;
      this._loaded = true;
    } catch (error) {
      if (error.status === 401) return;
      this.setData({ loading: false, error: error.message });
    } finally {
      this._loading = false;
    }
  },

  decorate(item, signed, index) {
    const nextDate = date.nextOccurrence(item.date, item.repeat);
    const days = date.daysFromToday(nextDate);
    const diff = date.daysFromToday(date.parseDate(item.date));
    const elapsedDays = Math.max(0, -diff) + (item.includeStartDay ? 1 : 0);
    const isCountdownMode = item.countMode !== 'elapsed';
    const pastOneTime = isCountdownMode && !item.repeat && days < 0;
    const elapsedFuture = !isCountdownMode && diff > 0;
    const group = pastOneTime || (!isCountdownMode && !elapsedFuture) ? 'elapsed' : 'countdown';

    let bigValue = 0;
    let bigUnit = '';
    let order = 0;
    let displayDate;

    if (group === 'countdown') {
      const target = isCountdownMode ? days : diff;
      bigValue = target === 0 ? '今天' : target;
      bigUnit = target === 0 ? '' : '天后';
      order = target;
      displayDate = isCountdownMode && item.repeat ? nextDate : date.parseDate(item.date);
    } else if (pastOneTime) {
      bigValue = Math.abs(days) === 0 ? '今天' : Math.abs(days);
      bigUnit = Math.abs(days) === 0 ? '' : '天前';
      order = 0;
      displayDate = date.parseDate(item.date);
    } else {
      bigValue = elapsedDays === 0 ? '今天' : elapsedDays;
      bigUnit = elapsedDays === 0 ? '' : '天前';
      order = 0;
      displayDate = date.parseDate(item.date);
    }

    const footnote = date.elapsedSince(item.date);

    return Object.assign({}, item, {
      days,
      diff,
      elapsedDays,
      group,
      tone: index % 6,
      hasPhoto: !!item.photoUrl,
      photo: (item.photoUrl && signed[item.photoUrl]) || '',
      bigValue,
      bigUnit,
      numCompact: String(bigValue).length > 3,
      numToday: bigValue === '今天',
      order,
      weekday: date.weekdayCN(displayDate),
      dateLabel: `${date.fmtDot(displayDate)} · ${date.weekdayCN(displayDate)}`,
      repeatText: item.repeat ? '每年' : '仅一次',
      footnote: footnote && footnote !== '不到一天' ? footnote : ''
    });
  },

  splitColumns(list) {
    const left = [];
    const right = [];
    let leftHeight = 0;
    let rightHeight = 0;

    list.forEach((item) => {
      const height = (item.hasPhoto ? 510 : 300) + (item.footnote ? 44 : 0);
      if (leftHeight <= rightHeight) {
        left.push(item);
        leftHeight += height;
      } else {
        right.push(item);
        rightHeight += height;
      }
    });

    return { left, right };
  },

  retry() {
    this.load();
  },

  loadDemo() {
    this._loaded = true;
    this.setData(Object.assign({ loading: false, error: '', guest: true }, demo.dates()));
  },

  needLogin() {
    if (!this.data.guest) return false;
    wx.showModal({
      title: '这是演示数据',
      content: '登录后才能添加或修改你们自己的纪念日。',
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

  addDate() {
    if (this.needLogin()) return;
    wx.navigateTo({ url: '/pages/date-edit/date-edit' });
  },

  openDate(event) {
    if (this.needLogin()) return;
    const id = event.currentTarget.dataset.id;
    if (!id) return;
    wx.navigateTo({ url: `/pages/date-edit/date-edit?id=${id}` });
  }
});
