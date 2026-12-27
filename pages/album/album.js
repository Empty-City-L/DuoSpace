const api = require('../../utils/api');
const date = require('../../utils/date');
const format = require('../../utils/format');
const image = require('../../utils/image');
const media = require('../../utils/media');
const demo = require('../../utils/demo');

Page({
  data: {
    statusBarHeight: 24,
    topScrim: 0,
    loading: true,
    guest: false,
    error: '',
    photos: [],
    albums: [],
    filter: 'all',
    filtered: [],
    storageText: '',
    sheetOpen: false,
    files: [],
    albumOptions: [],
    albumIndex: 0,
    albumName: '日常',
    caption: '',
    takenOn: '',
    uploading: false,
    progressText: ''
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
    if (tabBar) tabBar.setData({ selected: 1 });
    this.load();
  },

  onPullDownRefresh() {
    this.load().finally(() => wx.stopPullDownRefresh());
  },

  syncStorage() {
    const storage = getApp().globalData.storage;
    if (storage) {
      this.setData({
        storageText: `${format.fmtStorage(storage.usedBytes)} / ${format.fmtStorage(storage.quotaBytes)}`
      });
    }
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
      const data = await api.get('/api/photos');
      if (data.storage) app.setSession({ storage: data.storage });
      const albums = (data.albums || []).map((item) => ({
        id: item.id,
        key: String(item.id),
        name: item.name,
        kind: item.kind,
        count: item.count
      }));
      const photos = (data.photos || []).map((item) => ({
        id: item.id,
        source: item.source || 'photo',
        dateId: item.dateId || null,
        albumId: item.albumId,
        albumKey: item.albumId === null || item.albumId === undefined ? '' : String(item.albumId),
        caption: item.caption,
        takenOn: item.takenOn,
        shortDate: item.takenOn
          ? `${Number(item.takenOn.slice(5, 7))}.${Number(item.takenOn.slice(8, 10))}`
          : '',
        path: item.url
      }));
      const signed = await media.signAll(photos.map((item) => item.path));
      photos.forEach((item) => {
        item.url = signed[item.path] || api.assetUrl(item.path);
      });
      const uploadAlbums = albums.filter((item) => item.kind !== 'dates');
      const defaultIndex = Math.max(
        0,
        uploadAlbums.findIndex((item) => item.kind === 'daily')
      );

      this.setData({
        loading: false,
        photos,
        albums,
        albumOptions: uploadAlbums,
        albumIndex: defaultIndex,
        albumName: uploadAlbums[defaultIndex] ? uploadAlbums[defaultIndex].name : '日常',
        takenOn: this.data.takenOn || date.todayISO(),
        storageText: data.storage
          ? `${format.fmtStorage(data.storage.usedBytes)} / ${format.fmtStorage(data.storage.quotaBytes)}`
          : this.data.storageText
      });
      if (this.data.filter !== 'all' && !albums.some((item) => item.key === this.data.filter)) {
        this.setData({ filter: 'all' });
      }
      this.applyFilter(this.data.filter);
      this.syncStorage();
      app.globalData.albumDirty = false;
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
    this._loaded = true;
    this.setData(Object.assign({ loading: false, error: '', guest: true, filter: 'all', sheetOpen: false, files: [], uploading: false }, demo.album()));
    this.applyFilter('all');
  },

  needLogin() {
    if (!this.data.guest) return false;
    wx.showModal({
      title: '这是演示数据',
      content: '登录后才能上传或删除你们自己的照片。',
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

  applyFilter(key) {
    const filtered = key === 'all'
      ? this.data.photos
      : this.data.photos.filter((item) => item.albumKey === String(key));
    this.setData({ filter: key, filtered });
  },

  setFilter(event) {
    const key = event.currentTarget.dataset.key;
    this.applyFilter(key || 'all');
  },

  preview(event) {
    if (Date.now() - (this._suppressPreview || 0) < 500) return;
    const index = Number(event.currentTarget.dataset.index) || 0;
    const urls = this.data.filtered.map((item) => item.url);
    if (!urls.length) return;
    wx.previewImage({ urls, current: urls[index] });
  },

  async openPicker() {
    if (this.needLogin()) return;
    try {
      const paths = await image.chooseMedia(9);
      if (!paths.length) return;
      this.setData({
        sheetOpen: true,
        files: paths,
        caption: '',
        takenOn: date.todayISO(),
        uploading: false,
        progressText: ''
      });
    } catch (error) {
      if (!/cancel/i.test(error.errMsg || '')) {
        wx.showToast({ title: error.message || '选择照片失败', icon: 'none' });
      }
    }
  },

  closeSheet() {
    if (this.data.uploading) {
      wx.showToast({ title: '正在上传，稍等一下', icon: 'none' });
      return;
    }
    this.setData({ sheetOpen: false, files: [], progressText: '' });
  },

  removeFile(event) {
    if (this.data.uploading) return;
    const index = Number(event.currentTarget.dataset.index);
    const files = this.data.files.slice();
    files.splice(index, 1);
    this.setData({ files });
    if (!files.length) this.setData({ sheetOpen: false });
  },

  onCaption(event) {
    this.setData({ caption: event.detail.value });
  },

  onAlbumChange(event) {
    const index = Number(event.detail.value) || 0;
    const album = this.data.albumOptions[index];
    this.setData({
      albumIndex: index,
      albumName: album ? album.name : '日常'
    });
  },

  onTakenOn(event) {
    this.setData({ takenOn: event.detail.value });
  },

  async upload() {
    if (this.needLogin()) return;
    if (this.data.uploading || !this.data.files.length) return;
    const app = getApp();
    const files = this.data.files.slice();
    const caption = String(this.data.caption || '').trim();
    const takenOn = this.data.takenOn || date.todayISO();
    const album = this.data.albumOptions[this.data.albumIndex];
    let done = 0;

    this.setData({ uploading: true, progressText: `准备上传 · 共 ${files.length} 张` });

    try {
      for (let index = 0; index < files.length; index += 1) {
        this.setData({ progressText: `上传中 ${index + 1}/${files.length}` });
        const result = await image.toDataUrl(files[index]);
        const res = await api.post('/api/photos', {
          image: result.dataUrl,
          caption,
          albumId: album ? album.id : undefined,
          takenOn
        });
        if (res.storage) app.setSession({ storage: res.storage });
        done += 1;
      }
      this.setData({ uploading: false, sheetOpen: false, files: [], progressText: '' });
      wx.showToast({ title: `上传了 ${done} 张 💗`, icon: 'none' });
      app.markDirty({ home: true, album: true });
      this.load(true);
    } catch (error) {
      this.setData({ uploading: false, progressText: '' });
      app.markDirty({ home: true, album: true });
      this.load(true);
      wx.showModal({
        title: done ? `已上传 ${done} 张` : '上传失败',
        content: error.message || '检查一下网络和图片大小再试试',
        showCancel: false
      });
    }
  },

  onLongPress(event) {
    if (this.needLogin()) return;
    this._suppressPreview = Date.now();
    const index = Number(event.currentTarget.dataset.index);
    const photo = this.data.filtered[index];
    if (!photo) return;

    if (photo.source === 'date') {
      wx.showModal({
        title: '纪念日照片',
        content: '这张照片来自纪念日，去「纪念日」页修改会更方便。',
        showCancel: false
      });
      return;
    }

    wx.showActionSheet({
      itemList: ['查看大图', '删除照片'],
      success: (res) => {
        if (res.tapIndex === 0) {
          this.preview(event);
          return;
        }
        wx.showModal({
          title: '删除这张照片？',
          content: '删除后网页和 App 里也会一起消失。',
          confirmText: '删除',
          confirmColor: '#d83a52',
          success: async (modal) => {
            if (!modal.confirm) return;
            try {
              const result = await api.del(`/api/photos/${photo.id}`);
              if (result.storage) getApp().setSession({ storage: result.storage });
              wx.showToast({ title: '删掉了', icon: 'none' });
              getApp().markDirty({ home: true, album: true });
              this.load(true);
            } catch (error) {
              wx.showToast({ title: error.message, icon: 'none' });
            }
          }
        });
      }
    });
  }
});
