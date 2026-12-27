const api = require('../../utils/api');

Page({
  data: {
    loading: true,
    error: '',
    code: '',
    letter: null
  },

  onLoad(options) {
    const code = String((options && options.code) || '').trim().toUpperCase().slice(0, 6);
    if (!code) {
      this.setData({ loading: false, error: '邀请码不完整' });
      return;
    }
    this.setData({ code });
    this.load(code);
  },

  async load(code) {
    this.setData({ loading: true, error: '' });
    try {
      const letter = await api.request(`/api/welcome?code=${encodeURIComponent(code)}`, {
        auth: false
      });
      this.setData({ loading: false, letter });
    } catch (error) {
      this.setData({ loading: false, error: error.message || '这封信不见了' });
    }
  },

  retry() {
    if (this.data.code) this.load(this.data.code);
  },

  copyCode() {
    const code = (this.data.letter && this.data.letter.inviteCode) || this.data.code;
    if (!code) return;
    wx.setClipboardData({
      data: code,
      success() {
        wx.showToast({ title: '邀请码已复制', icon: 'none' });
      }
    });
  },

  copyLink() {
    if (!this.data.code) return;
    wx.setClipboardData({
      data: `${api.getBaseUrl()}/for/${this.data.code}`,
      success() {
        wx.showToast({ title: '分享链接已复制', icon: 'none' });
      }
    });
  }
});
