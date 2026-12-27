const api = require('../../utils/api');
const date = require('../../utils/date');
const format = require('../../utils/format');
const image = require('../../utils/image');
const media = require('../../utils/media');

Page({
  data: {
    loading: false,
    saving: false,
    deleting: false,
    isEdit: false,
    id: 0,
    emojis: format.DATE_EMOJIS,
    form: {
      title: '',
      date: '',
      emoji: '💗',
      repeat: true,
      countMode: 'countdown',
      includeStartDay: false,
      showOnHome: true
    },
    photo: '',
    photoChanged: false,
    preview: '',
    error: ''
  },

  onLoad(options) {
    const id = Number(options && options.id) || 0;
    const today = date.todayISO();
    const form = Object.assign({}, this.data.form, { date: today });
    this.setData({
      id,
      isEdit: !!id,
      form,
      preview: this.buildPreview(form)
    });
    wx.setNavigationBarTitle({ title: id ? '编辑纪念日' : '添加纪念日' });
    if (id) this.loadDate(id);
  },

  async loadDate(id) {
    this.setData({ loading: true, error: '' });
    const app = getApp();
    const session = await app.requireLogin();
    if (!session) return;
    try {
      const data = await api.get('/api/dates');
      const item = (data.dates || []).find((row) => Number(row.id) === id);
      if (!item) throw new Error('这个日子不存在了');
      const form = {
        title: item.title,
        date: item.date,
        emoji: item.emoji || '💗',
        repeat: item.repeat !== false,
        countMode: item.countMode === 'elapsed' ? 'elapsed' : 'countdown',
        includeStartDay: !!item.includeStartDay,
        showOnHome: item.showOnHome !== false
      };
      const signed = await media.signAll([item.photoUrl]);
      this.setData({
        loading: false,
        form,
        photo: (item.photoUrl && signed[item.photoUrl]) || api.assetUrl(item.photoUrl),
        photoChanged: false,
        preview: this.buildPreview(form)
      });
    } catch (error) {
      this.setData({ loading: false, error: error.message });
    }
  },

  buildPreview(form) {
    if (!form.date) return '';
    if (form.countMode === 'elapsed') {
      const diff = date.daysFromToday(date.parseDate(form.date));
      if (diff > 0) return `这一天还有 ${diff} 天到来`;
      const days = Math.max(0, -diff) + (form.includeStartDay ? 1 : 0);
      return days === 0 ? '从今天开始' : `已经走过 ${days} 天`;
    }
    const next = date.nextOccurrence(form.date, form.repeat);
    const days = date.daysFromToday(next);
    if (days === 0) return '就是今天 🎉';
    return `下一次 ${date.fmtDot(next)} · 还有 ${days} 天`;
  },

  updateForm(patch) {
    const form = Object.assign({}, this.data.form, patch);
    this.setData({
      form,
      preview: this.buildPreview(form),
      error: ''
    });
  },

  onTitle(event) {
    this.updateForm({ title: event.detail.value });
  },

  pickEmoji(event) {
    this.updateForm({ emoji: event.currentTarget.dataset.emoji });
  },

  onDate(event) {
    this.updateForm({ date: event.detail.value });
  },

  pickMode(event) {
    this.updateForm({ countMode: event.currentTarget.dataset.mode });
  },

  onSwitch(event) {
    const field = event.currentTarget.dataset.field;
    if (!field) return;
    this.updateForm({ [field]: event.detail.value });
  },

  async choosePhoto() {
    try {
      const paths = await image.chooseMedia(1);
      if (!paths.length) return;
      this.setData({ photo: paths[0], photoChanged: true, error: '' });
    } catch (error) {
      if (!/cancel/i.test(error.errMsg || '')) {
        wx.showToast({ title: error.message || '选择照片失败', icon: 'none' });
      }
    }
  },

  previewPhoto() {
    if (!this.data.photo) return;
    wx.previewImage({ urls: [this.data.photo] });
  },

  removePhoto() {
    this.setData({ photo: '', photoChanged: true });
  },

  async save() {
    if (this.data.saving) return;
    const form = this.data.form;
    const title = String(form.title || '').trim();
    if (!title) {
      this.setData({ error: '给这个日子起个名字吧' });
      return;
    }
    if (!form.date) {
      this.setData({ error: '选一个日期吧' });
      return;
    }

    this.setData({ saving: true, error: '' });
    const app = getApp();

    try {
      let imageData;
      if (this.data.photoChanged && this.data.photo) {
        wx.showLoading({ title: '处理照片…', mask: true });
        const result = await image.toDataUrl(this.data.photo);
        imageData = result.dataUrl;
        wx.hideLoading();
      } else if (this.data.photoChanged && !this.data.photo) {
        imageData = '';
      }

      const payload = {
        title,
        date: form.date,
        emoji: form.emoji || '💗',
        repeat: form.repeat !== false,
        countMode: form.countMode === 'elapsed' ? 'elapsed' : 'countdown',
        includeStartDay: form.includeStartDay === true,
        showOnHome: form.showOnHome !== false
      };
      if (imageData !== undefined) payload.image = imageData;

      const result = this.data.isEdit
        ? await api.patch(`/api/dates/${this.data.id}`, payload)
        : await api.post('/api/dates', payload);

      if (result.storage) app.setSession({ storage: result.storage });
      app.markDirty({ home: true, dates: true, album: true });
      wx.showToast({ title: this.data.isEdit ? '改好啦' : '记下啦 💗', icon: 'none' });
      setTimeout(() => wx.navigateBack(), 500);
    } catch (error) {
      wx.hideLoading();
      this.setData({ saving: false, error: error.message });
      wx.showToast({ title: error.message, icon: 'none' });
      if (error.status === 413) {
        wx.showModal({ title: '照片太大了', content: error.message, showCancel: false });
      }
    }
  },

  removeDate() {
    if (this.data.deleting) return;
    wx.showModal({
      title: '删除这个纪念日？',
      content: '配图和倒计时会一起消失，网页和 App 也会同步。',
      confirmText: '删除',
      confirmColor: '#d83a52',
      success: async (modal) => {
        if (!modal.confirm) return;
        this.setData({ deleting: true });
        try {
          const result = await api.del(`/api/dates/${this.data.id}`);
          if (result.storage) getApp().setSession({ storage: result.storage });
          getApp().markDirty({ home: true, dates: true, album: true });
          wx.showToast({ title: '删掉了', icon: 'none' });
          setTimeout(() => wx.navigateBack(), 400);
        } catch (error) {
          this.setData({ deleting: false });
          wx.showToast({ title: error.message, icon: 'none' });
        }
      }
    });
  }
});
