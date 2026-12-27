const config = require('../../config');

Page({
  data: {
    url: '',
    error: ''
  },

  onLoad(options) {
    let url = '';
    try {
      url = decodeURIComponent((options && options.url) || '');
    } catch (error) {
      url = '';
    }
    const title = (options && options.title) || '打开页面';
    wx.setNavigationBarTitle({ title });

    const allowedHost = config.baseUrl.replace(/^https?:\/\//, '');
    const matched = /^https:\/\/([^/?#]+)(\/[^?#]*)?/.exec(url);
    if (!matched || matched[1] !== allowedHost) {
      this.setData({ error: '页面地址不正确' });
      wx.showToast({ title: '页面地址不正确', icon: 'none' });
      return;
    }
    this.setData({ url });
  },

  onShareAppMessage() {
    if (!this.data.url) {
      return { title: '恋语轻记', path: '/pages/login/login' };
    }
    return {
      title: '给你留了一页悄悄话 💗',
      path: `/pages/webview/webview?url=${encodeURIComponent(this.data.url)}&title=${encodeURIComponent('悄悄话')}`
    };
  }
});
