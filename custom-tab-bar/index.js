Component({
  data: {
    selected: 0,
    list: [
      {
        pagePath: '/pages/home/home',
        text: '首页',
        iconPath: '/images/tab-home-line.png',
        selectedIconPath: '/images/tab-home-line-on.png'
      },
      {
        pagePath: '/pages/album/album',
        text: '相册',
        iconPath: '/images/tab-album-line.png',
        selectedIconPath: '/images/tab-album-line-on.png'
      },
      {
        pagePath: '/pages/dates/dates',
        text: '纪念日',
        iconPath: '/images/tab-date-line.png',
        selectedIconPath: '/images/tab-date-line-on.png'
      },
      {
        pagePath: '/pages/notes/notes',
        text: '心语',
        iconPath: '/images/tab-heart-line.png',
        selectedIconPath: '/images/tab-heart-line-on.png'
      },
      {
        pagePath: '/pages/me/me',
        text: '我的',
        iconPath: '/images/tab-me-line.png',
        selectedIconPath: '/images/tab-me-line-on.png'
      }
    ]
  },

  methods: {
    onSwitch(event) {
      const index = Number(event.currentTarget.dataset.index);
      const item = this.data.list[index];
      if (!item) return;
      if (index !== this.data.selected) this.setData({ selected: index });
      wx.switchTab({ url: item.pagePath });
    }
  }
});
