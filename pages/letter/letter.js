const api = require('../../utils/api');
const date = require('../../utils/date');
const format = require('../../utils/format');

Page({
  data: {
    loading: true,
    error: '',
    tab: 'write',
    styles: format.LETTER_STYLES,
    form: {
      style: 'paper',
      toName: '',
      title: '',
      body: '',
      sign: ''
    },
    saving: false,
    letters: [],
    result: null,
    resultOpen: false
  },

  onShow() {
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
      const res = await api.get('/api/letters');
      const letters = (res.letters || []).map((item) => {
        const style = format.styleInfo(item.style);
        return Object.assign({}, item, {
          bg: style.bg,
          styleName: style.name,
          timeText: date.beijingShort(item.createdAt),
          openedText: item.openedCount
            ? `已被打开 ${item.openedCount} 次`
            : '还没被打开'
        });
      });
      this.setData({ loading: false, error: '', letters });
    } catch (error) {
      if (error.status === 401) return;
      this.setData({ loading: false, error: error.message });
    }
  },

  retry() {
    this.load();
  },

  pickTab(event) {
    const tab = event.currentTarget.dataset.tab;
    if (tab) this.setData({ tab });
  },

  pickStyle(event) {
    const style = event.currentTarget.dataset.style;
    this.setData({ 'form.style': style });
  },

  onField(event) {
    const field = event.currentTarget.dataset.field;
    if (!field) return;
    this.setData({ [`form.${field}`]: event.detail.value });
  },

  async createLetter() {
    if (this.data.saving) return;
    const form = this.data.form;
    const title = String(form.title || '').trim();
    const body = String(form.body || '').trim();
    if (!title) return this.toast('给这封信写个标题吧');
    if (!body) return this.toast('信里还没有内容');

    this.setData({ saving: true });
    try {
      const res = await api.post('/api/letters', {
        style: form.style,
        toName: String(form.toName || '').trim(),
        title,
        body,
        sign: String(form.sign || '').trim()
      });
      const style = format.styleInfo(form.style);
      const letter = {
        id: res.id,
        code: res.code,
        url: res.url,
        style: form.style,
        styleName: style.name,
        bg: style.bg,
        title,
        toName: String(form.toName || '').trim(),
        sign: String(form.sign || '').trim(),
        openedCount: 0,
        openedText: '还没被打开',
        timeText: date.beijingShort(new Date().toISOString())
      };
      this.setData({
        saving: false,
        letters: [letter].concat(this.data.letters),
        result: letter,
        resultOpen: true,
        form: Object.assign({}, form, { title: '', body: '', toName: '', sign: '' })
      });
    } catch (error) {
      this.setData({ saving: false });
      this.toast(error.message);
    }
  },

  closeResult() {
    this.setData({ resultOpen: false });
  },

  copyLink(event) {
    const url = (event.currentTarget.dataset.url) || (this.data.result && this.data.result.url);
    if (!url) return;
    wx.setClipboardData({
      data: url,
      success() {
        wx.showToast({ title: '链接已复制', icon: 'none' });
      }
    });
  },

  openLetter(event) {
    const url = (event.currentTarget.dataset.url) || (this.data.result && this.data.result.url);
    if (!url) return;
    this.setData({ resultOpen: false });
    wx.setClipboardData({
      data: url,
      success() {
        wx.showModal({
          title: '在浏览器里拆信',
          content: '个人主体小程序不支持 web-view，链接已经复制。粘贴到浏览器或发到微信聊天里打开，就能看到网页版拆信动画。',
          showCancel: false,
          confirmText: '知道啦'
        });
      }
    });
  },

  deleteLetter(event) {
    const id = event.currentTarget.dataset.id;
    if (!id) return;
    wx.showModal({
      title: '收回这封信？',
      content: '收回后，之前的链接就打不开了。',
      confirmText: '收回',
      confirmColor: '#d83a52',
      success: async (modal) => {
        if (!modal.confirm) return;
        try {
          await api.del(`/api/letters/${id}`);
          this.setData({ letters: this.data.letters.filter((item) => Number(item.id) !== Number(id)) });
          wx.showToast({ title: '已收回', icon: 'none' });
        } catch (error) {
          this.toast(error.message);
        }
      }
    });
  },

  toast(message) {
    wx.showToast({ title: message, icon: 'none' });
  },

  onShareAppMessage() {
    const result = this.data.result;
    return {
      title: result ? '给你写了一封信 💌' : '恋语轻记 · 给 TA 写一封信',
      path: '/pages/letter/letter'
    };
  }
});
